import type { CodigoInstitucion } from "@/lib/validaciones/instituciones";

/**
 * Dominio FIJO del correo institucional por institución (pedido de Sebas,
 * 2026-12-01). En el registro y en las ediciones del admin la persona elige
 * la institución y el dominio queda bloqueado a la derecha del campo: solo se
 * escribe la parte de la izquierda (antes de la @).
 *
 * Un solo módulo para el formulario (cliente), los esquemas zod (servidor) y
 * las pruebas. La base valida el mismo dominio con
 * `public.dominios_correo_institucional()` (migración
 * `20261201000000_dominio_correo_institucional_fijo.sql`): si cambia este
 * dominio, cambia también esa función.
 *
 * Antes se aceptaban también @policia.gov.co y @buzonejercito.mil.co; al
 * 2026-12-01 ningún correo guardado los usaba.
 */
export const DOMINIO_INSTITUCIONAL: Record<CodigoInstitucion, string> = {
  policia: "correo.policia.gov.co",
  ejercito: "ejercito.mil.co",
};

/** Lista de dominios aceptados (hoy uno por institución). */
export const DOMINIOS_INSTITUCIONALES: Record<CodigoInstitucion, readonly string[]> = {
  policia: [DOMINIO_INSTITUCIONAL.policia],
  ejercito: [DOMINIO_INSTITUCIONAL.ejercito],
};

/** Mensajes por institución cuando el correo no es del dominio. */
export const MENSAJE_DOMINIO_INSTITUCIONAL: Record<CodigoInstitucion, string> = {
  policia: `Usa tu correo institucional de la Policía (@${DOMINIO_INSTITUCIONAL.policia})`,
  ejercito: `Usa tu correo institucional del Ejército (@${DOMINIO_INSTITUCIONAL.ejercito})`,
};

/**
 * Parte local permitida (lo que va antes de la @): letras, números, punto,
 * guion, guion bajo y +; sin empezar/terminar en punto ni puntos seguidos.
 */
const PARTE_LOCAL = /^[a-z0-9_+-]+(\.[a-z0-9_+-]+)*$/;

/** ¿La parte local (antes de la @) tiene un formato aceptable? */
export function parteLocalValida(parte: string): boolean {
  const limpia = parte.trim().toLowerCase();
  return limpia.length > 0 && limpia.length <= 64 && PARTE_LOCAL.test(limpia);
}

/**
 * Limpia lo que la persona escribe en la casilla de la izquierda: si pega el
 * correo completo, se queda con lo de antes de la @; quita espacios y pasa a
 * minúsculas.
 */
export function limpiarParteLocal(texto: string): string {
  const arroba = texto.indexOf("@");
  return (arroba >= 0 ? texto.slice(0, arroba) : texto).replace(/\s+/g, "").toLowerCase();
}

/** Parte local de un correo guardado (lo de antes de la última @). */
export function parteLocalDe(correo: string | null | undefined): string {
  if (!correo) return "";
  const arroba = correo.lastIndexOf("@");
  return limpiarParteLocal(arroba >= 0 ? correo.slice(0, arroba) : correo);
}

/** Correo completo con el dominio fijo de la institución ("" si no hay parte local). */
export function armarCorreoInstitucional(parteLocal: string, institucion: CodigoInstitucion): string {
  const local = limpiarParteLocal(parteLocal);
  return local ? `${local}@${DOMINIO_INSTITUCIONAL[institucion]}` : "";
}

/**
 * ¿El correo es `parte-local@dominio-fijo` de la institución? Compara el
 * dominio EXACTO (sin mayúsculas, sin comodines de subdominio) y revisa la
 * parte local.
 */
export function correoInstitucionalValido(correo: string, institucion: CodigoInstitucion): boolean {
  const limpio = correo.trim().toLowerCase();
  const arroba = limpio.lastIndexOf("@");
  if (arroba < 1) return false;
  return (
    DOMINIOS_INSTITUCIONALES[institucion].includes(limpio.slice(arroba + 1)) &&
    parteLocalValida(limpio.slice(0, arroba))
  );
}
