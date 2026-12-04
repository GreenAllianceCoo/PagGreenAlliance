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
 * Integrante del equipo directivo fijo de /quienes-somos (Ricardo, Breinner,
 * Sebastian) que corresponde a este nombre, o null.
 * - Todas las palabras del directivo están en el nombre («Sebastian Sandoval X»).
 * - Si es ADMIN, basta el primer nombre o un apellido del directivo: en la base
 *   el nombre puede estar incompleto («Sebastian», «Sebas», «Breiner Prieto»).
 *   A un asesor no se le aplica (un asesor «Sebastian Pérez» no es el CTO).
 */
export function directivoDe(nombreCompleto: string, esAdmin = false) {
  const delUsuario = palabras(nombreCompleto);
  const conjunto = new Set(delUsuario);
  const exacto = EQUIPO_DIRECTIVO.find((d) => palabras(d.nombre).every((p) => conjunto.has(p)));
  if (exacto || !esAdmin || delUsuario.length === 0) return exacto ?? null;
  const primero = delUsuario[0];
  return (
    EQUIPO_DIRECTIVO.find((d) => {
      const [nombre, ...apellidos] = palabras(d.nombre);
      const mismoNombre = primero === nombre || (primero.length >= 4 && nombre.startsWith(primero));
      return mismoNombre || apellidos.some((a) => conjunto.has(a));
    }) ?? null
  );
}

/**
 * Foto del carné (demostración del admin y «Mi perfil»): la misma de /quienes-somos.
 * 1. La foto pública que subió la persona o el admin (bucket fotos-equipo).
 * 2. Si no hay, la del equipo directivo que corresponde (directivoDe).
 * 3. Si tampoco, el avatar por defecto.
 * Función pura: sirve en el servidor y en las pruebas.
 */
export function fotoDemoDeQuienesSomos(
  nombreCompleto: string,
  fotoPublicaPath: string | null | undefined,
  urlSupabase = process.env.NEXT_PUBLIC_SUPABASE_URL,
  esAdmin = false,
): string {
  if (fotoPublicaPath && rutaFotoEquipoValida(fotoPublicaPath) && urlSupabase) {
    return urlFotoEquipo(fotoPublicaPath, urlSupabase);
  }
  return directivoDe(nombreCompleto, esAdmin)?.foto ?? FOTO_EQUIPO_POR_DEFECTO;
}

/** Cargo del equipo directivo (CEO, COO, CTO) que corresponde, o null. Mismo criterio que la foto. */
export function cargoDirectivo(nombreCompleto: string, esAdmin = false): string | null {
  return directivoDe(nombreCompleto, esAdmin)?.cargo ?? null;
}

/**
 * Nombre para el carné: el de la base, salvo que a un directivo le falte el
 * apellido allí («Sebastian» → «Sebastian Sandoval», como en Quiénes somos).
 */
export function nombreParaMostrar(nombreCompleto: string, esAdmin = false): string {
  const limpio = nombreCompleto.trim().replace(/\s+/g, " ");
  const directivo = directivoDe(limpio, esAdmin);
  if (directivo && palabras(limpio).length < palabras(directivo.nombre).length) return directivo.nombre;
  return limpio;
}

/** ¿La foto que se ve es la que el propio integrante subió (y no la de la página o el avatar)? */
export function tieneFotoPropia(fotoPublicaPath: string | null | undefined): boolean {
  return Boolean(fotoPublicaPath && rutaFotoEquipoValida(fotoPublicaPath));
}
