/**
 * Fotos del equipo para /quienes-somos (bucket PÚBLICO `fotos-equipo`,
 * migración 20261204000000_editar_eliminar_asesores). Solo JPG o PNG: los
 * Mac antiguos no abren WebP. Las funciones de aquí son puras (sirven en el
 * servidor, en el cliente y en las pruebas).
 */

export const BUCKET_FOTOS_EQUIPO = "fotos-equipo";
export const PESO_MAXIMO_FOTO_EQUIPO = 2 * 1024 * 1024;
export const TIPOS_FOTO_EQUIPO = ["image/jpeg", "image/png"] as const;
/** Máximo de la descripción pública (igual que perfiles_descripcion_publica_chk). */
export const MAX_DESCRIPCION_PUBLICA = 400;
export const FOTO_EQUIPO_POR_DEFECTO = "/avatars/avatar-default.png";

/** Igual que perfiles_foto_publica_path_chk. */
const RUTA_VALIDA = /^[0-9a-f-]{36}\/[0-9a-z-]{8,40}\.(jpg|png)$/;

export function rutaFotoEquipoValida(ruta: string) {
  return RUTA_VALIDA.test(ruta);
}

/** «<perfilId>/foto-<marca>.<ext>»: un nombre nuevo cada vez (evita la caché del navegador). */
export function rutaNuevaFotoEquipo(perfilId: string, tipo: (typeof TIPOS_FOTO_EQUIPO)[number], marca: string) {
  const extension = tipo === "image/png" ? "png" : "jpg";
  return `${perfilId}/foto-${marca.toLowerCase().replace(/[^0-9a-z]/g, "").slice(0, 30)}.${extension}`;
}

/** Revisa los primeros bytes: JPEG empieza por FF D8 FF y PNG por 89 50 4E 47. */
export function tipoRealDeImagen(bytes: Uint8Array): (typeof TIPOS_FOTO_EQUIPO)[number] | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes.length >= 4 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return "image/png";
  }
  return null;
}

/** URL pública de la foto, o el avatar por defecto si no hay. */
export function urlFotoEquipo(ruta: string | null | undefined, urlSupabase = process.env.NEXT_PUBLIC_SUPABASE_URL) {
  if (!ruta || !urlSupabase || !rutaFotoEquipoValida(ruta)) return FOTO_EQUIPO_POR_DEFECTO;
  return `${urlSupabase.replace(/\/$/, "")}/storage/v1/object/public/${BUCKET_FOTOS_EQUIPO}/${ruta}`;
}
