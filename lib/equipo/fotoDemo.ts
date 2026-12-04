import { EQUIPO_DIRECTIVO } from "@/components/pantallas/landing/quienesSomosData";
import { FOTO_EQUIPO_POR_DEFECTO, rutaFotoEquipoValida, urlFotoEquipo } from "./fotos";

/** Minúsculas, sin tildes y en palabras («Varón» → «varon»). */
function palabras(nombre: string): string[] {
  return nombre
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter(Boolean);
}

/**
 * Foto del carné en la demostración de /admin/demo (pedido de Sebas,
 * 2026-12-04): la misma de /quienes-somos.
 * 1. La foto pública que el admin subió en /admin/asesores (bucket fotos-equipo).
 * 2. Si no hay, la del equipo directivo fijo cuyo nombre coincide (todas sus
 *    palabras están en el nombre completo: «Sebastian Sandoval X» → CTO).
 * 3. Si tampoco, el avatar por defecto.
 * Función pura: sirve en el servidor y en las pruebas.
 */
export function fotoDemoDeQuienesSomos(
  nombreCompleto: string,
  fotoPublicaPath: string | null | undefined,
  urlSupabase = process.env.NEXT_PUBLIC_SUPABASE_URL,
): string {
  if (fotoPublicaPath && rutaFotoEquipoValida(fotoPublicaPath) && urlSupabase) {
    return urlFotoEquipo(fotoPublicaPath, urlSupabase);
  }
  const delUsuario = new Set(palabras(nombreCompleto));
  const directivo = EQUIPO_DIRECTIVO.find((d) => palabras(d.nombre).every((p) => delUsuario.has(p)));
  return directivo?.foto ?? FOTO_EQUIPO_POR_DEFECTO;
}

/** Cargo del equipo directivo fijo (CEO, COO, CTO) cuyo nombre coincide, o null. Mismo criterio que la foto. */
export function cargoDirectivo(nombreCompleto: string): string | null {
  const delUsuario = new Set(palabras(nombreCompleto));
  return EQUIPO_DIRECTIVO.find((d) => palabras(d.nombre).every((p) => delUsuario.has(p)))?.cargo ?? null;
}

/** ¿La foto que se ve es la que el propio integrante subió (y no la de la página o el avatar)? */
export function tieneFotoPropia(fotoPublicaPath: string | null | undefined): boolean {
  return Boolean(fotoPublicaPath && rutaFotoEquipoValida(fotoPublicaPath));
}
