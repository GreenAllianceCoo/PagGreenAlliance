// P7 · Tablero del asesor mes a mes: `asesor_tendencia_meses()` (migración 20261212100000).
// Solo conteos de SU cartera; nada personal. Sin `server-only`: se prueba sin Supabase.
import type { SupabaseClient } from "@supabase/supabase-js";
import { numeroSeguro } from "@/lib/admin/metricas";

export type MesAsesor = {
  /** «2026-12». */
  mes: string;
  afiliaciones: number;
  aprobadas: number;
  operando: number;
  desembolsos: number;
};

export const MESES_TENDENCIA_ASESOR = 6;

/** null (no atiende hoy, la RPC no existe todavía o falló) => null: el bloque no se muestra. */
export function normalizarTendenciaAsesor(crudo: unknown): MesAsesor[] | null {
  if (!Array.isArray(crudo)) return null;
  const meses: MesAsesor[] = [];
  for (const f of crudo) {
    if (!f || typeof f !== "object") continue;
    const r = f as Record<string, unknown>;
    const mes = typeof r.mes === "string" ? r.mes.slice(0, 7) : "";
    if (!/^\d{4}-\d{2}$/.test(mes)) continue;
    meses.push({
      mes,
      afiliaciones: numeroSeguro(r.afiliaciones),
      aprobadas: numeroSeguro(r.aprobadas),
      operando: numeroSeguro(r.operando),
      desembolsos: numeroSeguro(r.desembolsos),
    });
  }
  meses.sort((a, b) => a.mes.localeCompare(b.mes));
  return meses.length > 0 ? meses : null;
}

export async function cargarTendenciaAsesor(supabase: SupabaseClient): Promise<MesAsesor[] | null> {
  const { data, error } = await supabase.rpc("asesor_tendencia_meses", { p_meses: MESES_TENDENCIA_ASESOR });
  if (error) return null;
  return normalizarTendenciaAsesor(data);
}

/** «+3 vs. noviembre», «−1 vs. noviembre», «igual que noviembre». */
export function cambioVsAnterior(actual: number, anterior: number): { texto: string; tono: "sube" | "baja" | "igual" } {
  const d = actual - anterior;
  if (d === 0) return { texto: "igual", tono: "igual" };
  return { texto: d > 0 ? `+${d}` : `−${Math.abs(d)}`, tono: d > 0 ? "sube" : "baja" };
}

/** % de afiliaciones aprobadas en todo el periodo (null sin afiliaciones). */
export function tasaAprobacion(meses: MesAsesor[]): number | null {
  const total = meses.reduce((s, m) => s + m.afiliaciones, 0);
  if (total === 0) return null;
  const aprobadas = meses.reduce((s, m) => s + m.aprobadas, 0);
  return Math.round((aprobadas / total) * 100);
}
