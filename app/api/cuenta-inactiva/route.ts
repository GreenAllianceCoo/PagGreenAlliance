import { NextResponse, type NextRequest } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { PARAMETRO_CUENTA_INACTIVA } from "@/lib/asociado/inactivo";
import { createClient } from "@/lib/supabase/server";

/**
 * §12.6: destino de quien entra a /cuenta con la cuenta dada de baja. Cierra
 * la sesión (aquí sí se pueden escribir las cookies, en un componente de
 * servidor no) y lo manda a /ingresar con el aviso «Tu cuenta está inactiva».
 *
 * Revisión de seguridad 2026-12-03: es un GET (llega por redirect() desde las
 * páginas), así que otra página podía cerrarle la sesión a cualquiera con un
 * enlace o una imagen escondida. Ahora solo cierra la sesión si la cuenta de
 * verdad está inactiva, con la misma regla que las guardas: perfil con
 * `activo = false`, o un convenio oculto/eliminado (exigirConvenio). A una
 * cuenta activa la manda al inicio sin tocar su sesión.
 */
export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const url = request.nextUrl.clone();
  url.search = "";

  if (user && !(await cuentaInactiva(supabase, user.id))) {
    url.pathname = "/";
    return NextResponse.redirect(url);
  }

  if (user) await supabase.auth.signOut();
  url.pathname = "/ingresar";
  url.search = `?cuenta=${PARAMETRO_CUENTA_INACTIVA}`;
  return NextResponse.redirect(url);
}

async function cuentaInactiva(supabase: SupabaseClient, userId: string): Promise<boolean> {
  const { data: perfil } = await supabase.from("perfiles").select("rol, activo").eq("id", userId).maybeSingle();
  if (!perfil || perfil.activo === false) return true;
  if (perfil.rol !== "convenio") return false;

  const { data: convenioId } = await supabase.rpc("convenio_del_usuario");
  if (typeof convenioId !== "string" || convenioId.length === 0) return true;
  const { data: convenio } = await supabase.from("convenios").select("id").eq("id", convenioId).maybeSingle();
  return !convenio;
}
