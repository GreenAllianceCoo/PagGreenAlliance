import { createServerClient, type SetAllCookies } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/** Cabecera que lee public/sw.js (CABECERA_USUARIO allá). */
const CABECERA_USUARIO = "x-ga-usuario";

/**
 * - Refresca la sesión de Supabase (cookies).
 * - /cuenta y sus subrutas (p. ej. /cuenta/solicitar) requieren sesión:
 *   sin sesión → /ingresar.
 * - /admin y /asesor también requieren sesión (sin sesión → /ingresar). El
 *   ROL (admin / secretario / asesor) no se comprueba aquí: cada página y cada
 *   Server Action de esas dos áreas lo vuelven a comprobar con `exigirAdmin()`
 *   (solo admin), `exigirAdminOSecretario()` (Resumen y afiliaciones) o el
 *   equivalente del asesor, porque el proxy no es la única barrera.
 * - /cuenta con la pausa activa y rol asociado → /cuenta-pausada
 *   (estado_pausa_cuenta(), migración 20261018000000).
 * - /ingresar (y sus pasos) con sesión → /cuenta. Así los botones de la landing
 *   que apuntan a /ingresar («Mi cuenta», «Ingresar», «Solicitar crédito»,
 *   «Ver beneficios en mi cuenta») llevan a /cuenta cuando ya hay sesión.
 * Las páginas y Server Actions vuelven a comprobar la sesión: el proxy no es
 * la única barrera.
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet: Parameters<SetAllCookies>[0]) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  const { data: { user } } = await supabase.auth.getUser();
  const ruta = request.nextUrl.pathname;

  const redirigir = (destino: string) => {
    const url = request.nextUrl.clone();
    url.pathname = destino;
    url.search = "";
    const redireccion = NextResponse.redirect(url);
    // Conserva las cookies de sesión que Supabase haya refrescado.
    response.cookies.getAll().forEach((cookie) => redireccion.cookies.set(cookie));
    return redireccion;
  };

  const esPrivada =
    ruta === "/cuenta" || ruta.startsWith("/cuenta/") ||
    ruta === "/admin" || ruta.startsWith("/admin/") ||
    ruta === "/asesor" || ruta.startsWith("/asesor/") ||
    ruta === "/convenio" || ruta.startsWith("/convenio/");
  if (!user && esPrivada) return redirigir("/ingresar");

  // Pausa del ingreso de asociados (admin, /admin/plataforma): cubre páginas
  // y Server Actions de /cuenta. Si la consulta falla (p. ej. la migración aún
  // no está aplicada) no se bloquea a nadie.
  const esCuenta = ruta === "/cuenta" || ruta.startsWith("/cuenta/");
  if (user && esCuenta) {
    // La cuenta de una empresa en convenio no usa /cuenta (páginas ni Server
    // Actions): va a su panel (docs/spec-convenios.md §B2). /admin y /asesor
    // la mandan a /cuenta con sus propias guardas, y de aquí sigue a /convenio.
    const { data: perfil } = await supabase.from("perfiles").select("rol").eq("id", user.id).maybeSingle();
    if (perfil?.rol === "convenio") return redirigir("/convenio");
    const { data: pausa } = await supabase.rpc("estado_pausa_cuenta").maybeSingle<{ pausada: boolean }>();
    if (pausa?.pausada) return redirigir("/cuenta-pausada");
  }

  const esIngreso = ruta === "/ingresar" || ruta.startsWith("/ingresar/");
  if (user && esIngreso) return redirigir("/cuenta");

  // App instalable (public/sw.js): cada pantalla de /cuenta dice de quién es,
  // con una huella del id (nunca el id, la cédula ni el correo). El service
  // worker borra las copias de otra persona y solo muestra sin internet las
  // de quien tiene la sesión ahora.
  if (user && esCuenta) response.headers.set(CABECERA_USUARIO, await huellaUsuario(user.id));

  return response;
}

/** SHA-256 del id del usuario, recortado: identifica la sesión sin revelar quién es. */
async function huellaUsuario(id: string): Promise<string> {
  const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("ga-app:" + id)));
  let hex = "";
  for (let i = 0; i < 12; i++) hex += bytes[i].toString(16).padStart(2, "0");
  return hex;
}

export const config = {
  // "/cuenta/:path*" cubre /cuenta y /cuenta/solicitar. "/admin/:path*" y
  // "/asesor/:path*" solo exigen sesión aquí; el rol lo valida cada página.
  matcher: ["/cuenta/:path*", "/ingresar/:path*", "/admin/:path*", "/asesor/:path*", "/convenio/:path*"],
};
