// «Pagos del mes» en el Resumen del admin (mejora D6, dic-2026).
// Sumas por mes que calcula la base con `admin_pagos_resumen()`
// (migración 20261211300000). Solo admin. Sin datos personales.
// Sin `server-only` a propósito: recibe el cliente por parámetro y se prueba sin Supabase.
import type { SupabaseClient } from "@supabase/supabase-js";
import { numeroSeguro } from "@/lib/admin/metricas";

export type MesPagos = {
  /** 'AAAA-MM' (mes del desprendible). */
  mes: string;
  pagos: number;
  /** Suma de lo que llegó en los desprendibles. */
  recibido: number;
  /** Suma de lo que se le entrega a los asociados. */
  entregado: number;
  /** Suma del 30 % de la cooperativa. */
  cooperativa: number;
};

export type ResumenPagos = {
  meses: MesPagos[];
  /** Asociados activos con proceso en «operando» hoy. */
  operando: number;
  /** De esos, cuántos ya tienen el pago de este mes registrado. */
  conPagoMes: number;
  /** Pagos con fecha de entrega de hoy en adelante. */
  porEntregar: { conteo: number; monto: number };
};

/** Promedio entregado por pago. null si no hubo pagos. */
export function promedioPorPago(m: Pick<MesPagos, "pagos" | "entregado">): number | null {
  return m.pagos > 0 ? m.entregado / m.pagos : null;
}

/** Convierte el jsonb de la RPC. Cualquier cosa rara => null. */
export function normalizarResumenPagos(crudo: unknown): ResumenPagos | null {
  if (!crudo || typeof crudo !== "object" || Array.isArray(crudo)) return null;
  const r = crudo as Record<string, unknown>;
  if (!Array.isArray(r.meses)) return null;
  const meses: MesPagos[] = [];
  for (const fila of r.meses) {
    if (!fila || typeof fila !== "object" || Array.isArray(fila)) continue;
    const f = fila as Record<string, unknown>;
    if (typeof f.mes !== "string" || !/^\d{4}-\d{2}$/.test(f.mes)) continue;
    meses.push({
      mes: f.mes,
      pagos: numeroSeguro(f.pagos),
      recibido: numeroSeguro(f.recibido),
      entregado: numeroSeguro(f.entregado),
      cooperativa: numeroSeguro(f.cooperativa),
    });
  }
  const pe = (r.por_entregar ?? {}) as Record<string, unknown>;
  return {
    meses,
    operando: numeroSeguro(r.operando),
    conPagoMes: numeroSeguro(r.con_pago_mes),
    porEntregar: { conteo: numeroSeguro(pe.conteo), monto: numeroSeguro(pe.monto) },
  };
}

/** Cliente de SESIÓN (nunca service role). null si no es admin, falta la migración o falla. */
export async function cargarResumenPagos(supabase: SupabaseClient, meses = 12): Promise<ResumenPagos | null> {
  const { data, error } = await supabase.rpc("admin_pagos_resumen", { p_meses: meses });
  if (error) return null;
  return normalizarResumenPagos(data);
}
