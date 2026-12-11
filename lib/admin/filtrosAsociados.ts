// Filtros de /admin/asociados que llegan desde el Resumen (mejora D11, dic-2026):
// clic en un grado o en un estado del proceso abre la lista ya filtrada.
// Cuentan solo asociados ACTIVOS, igual que las cifras del Resumen
// (admin_metricas_dashboard). Funciones puras, sin Supabase.
import type { FilaAsociadoAdmin } from "@/lib/admin/asociados";
import { esEstadoProceso, ETIQUETA_ESTADO_PROCESO } from "@/lib/procesoEjecutivo";

export type FiltrosAsociados = {
  /** Código del grado ('PT', 'CT'…) o 'sin_grado'. */
  grado: string | null;
  /** Estado del proceso ejecutivo o 'sin_proceso'. */
  proceso: string | null;
};

/** Lee y valida `?grado=` y `?proceso=`. Lo que no sirve se ignora. */
export function leerFiltrosAsociados(params: { grado?: string; proceso?: string }): FiltrosAsociados {
  const grado = (params.grado ?? "").trim();
  const proceso = (params.proceso ?? "").trim();
  return {
    grado: grado === "sin_grado" || /^[A-Za-z]{1,6}$/.test(grado) ? grado : null,
    proceso: proceso === "sin_proceso" || esEstadoProceso(proceso) ? proceso : null,
  };
}

export function hayFiltrosAsociados(f: FiltrosAsociados): boolean {
  return f.grado !== null || f.proceso !== null;
}

/** Aplica los filtros. Con alguno puesto, solo deja los activos (como el Resumen). */
export function filtrarPorGradoYProceso<T extends Pick<FilaAsociadoAdmin, "grado" | "estadoProceso" | "activo">>(
  filas: T[],
  f: FiltrosAsociados,
): T[] {
  if (!hayFiltrosAsociados(f)) return filas;
  return filas.filter((fila) => {
    if (!fila.activo) return false;
    if (f.grado !== null && (fila.grado ?? "sin_grado") !== f.grado) return false;
    if (f.proceso !== null && (fila.estadoProceso ?? "sin_proceso") !== f.proceso) return false;
    return true;
  });
}

/** «Grado PT · Proceso Operando» para el aviso del filtro. */
export function textoFiltrosAsociados(f: FiltrosAsociados): string {
  const partes: string[] = [];
  if (f.grado !== null) partes.push(f.grado === "sin_grado" ? "Sin grado" : `Grado ${f.grado}`);
  if (f.proceso !== null) {
    partes.push(
      f.proceso === "sin_proceso"
        ? "Sin proceso"
        : `Proceso: ${esEstadoProceso(f.proceso) ? ETIQUETA_ESTADO_PROCESO[f.proceso] : f.proceso}`,
    );
  }
  return partes.join(" · ");
}

/** Enlace a /admin/asociados con el filtro. */
export function enlaceAsociados(f: Partial<FiltrosAsociados>): string {
  const p = new URLSearchParams();
  if (f.grado) p.set("grado", f.grado);
  if (f.proceso) p.set("proceso", f.proceso);
  const qs = p.toString();
  return qs ? `/admin/asociados?${qs}` : "/admin/asociados";
}
