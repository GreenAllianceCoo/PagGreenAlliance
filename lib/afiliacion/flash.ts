import "server-only";
import { cookies } from "next/headers";
import { enmascararCorreo } from "@/lib/mascara";
import { normalizarCodigoSeguimiento } from "@/lib/afiliacion/seguimiento";

/**
 * «Flash» de /afiliacion → /afiliacion/enviada: el correo ENMASCARADO y el
 * código de seguimiento (P3), en una cookie httpOnly de 10 minutos. Sin ella,
 * /afiliacion/enviada redirige a /afiliacion (mapa de botones §6).
 */
const COOKIE_ENVIADA = "ga_afiliacion_enviada";

export type FlashAfiliacion = { correoEnmascarado: string; codigo: string | null };

export async function guardarFlashAfiliacion(correo: string, codigo: string | null) {
  const datos = JSON.stringify({ c: enmascararCorreo(correo), s: codigo });
  const valor = Buffer.from(datos, "utf8").toString("base64url");
  (await cookies()).set(COOKIE_ENVIADA, valor, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/afiliacion",
    maxAge: 10 * 60,
  });
}

/** Datos del último envío, o null si no hay flash. */
export async function leerFlashAfiliacion(): Promise<FlashAfiliacion | null> {
  const valor = (await cookies()).get(COOKIE_ENVIADA)?.value;
  if (!valor) return null;
  return decodificarFlash(valor);
}

export function decodificarFlash(valor: string): FlashAfiliacion | null {
  let texto: string;
  try {
    texto = Buffer.from(valor, "base64url").toString("utf8");
  } catch {
    return null;
  }
  if (texto.length === 0 || texto.length > 400) return null;
  try {
    const datos = JSON.parse(texto) as { c?: unknown; s?: unknown };
    if (typeof datos.c === "string" && datos.c.length > 0 && datos.c.length <= 260) {
      const codigo = typeof datos.s === "string" ? normalizarCodigoSeguimiento(datos.s) : null;
      return { correoEnmascarado: datos.c, codigo };
    }
    return null;
  } catch {
    // Cookie de antes de P3: solo el correo enmascarado.
    return texto.length <= 260 ? { correoEnmascarado: texto, codigo: null } : null;
  }
}
