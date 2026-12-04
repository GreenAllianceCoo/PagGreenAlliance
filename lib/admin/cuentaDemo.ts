import type { DatosTarjetaReferidos } from "@/components/cuenta/TarjetaReferidos";

/** Código de ejemplo del cuadro de referidos en /admin/demo (6 caracteres, sin O/0/I/1, como los reales). */
export const CODIGO_REFERIDO_DEMO = "VERDE7";

/**
 * Cuadro de referidos de la demostración del admin: los admins no tienen código
 * (solo asociados), así que se muestra uno de ejemplo con la meta y el monto
 * REALES del programa (para explicar el bono con las cifras vigentes) y un
 * avance de ejemplo. No crea nada en la base.
 */
export function referidosDemo(
  programa: { activo: boolean; meta: number; monto: number },
  enlaceRegistro: string,
): DatosTarjetaReferidos {
  const meta = Math.max(1, programa.meta);
  return {
    codigo: CODIGO_REFERIDO_DEMO,
    personalizado: false,
    programaActivo: programa.activo,
    meta,
    monto: programa.monto,
    validos: Math.min(2, meta - 1),
    enProceso: 1,
    bonoEstado: null,
    bonoMonto: null,
    enlaceRegistro,
  };
}
