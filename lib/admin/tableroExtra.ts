// Resumen del admin, mejoras D7 (embudo de afiliación), D9 (metas del mes)
// y D10 (ranking de asesores). RPC de la migración 20261211400000.
// Sin `server-only` a propósito: reciben el cliente por parámetro y se prueban sin Supabase.
import type { SupabaseClient } from "@supabase/supabase-js";
import { numeroSeguro } from "@/lib/admin/metricas";

// ---------------------------------------------------------------- D7
export type MesEmbudo = { mes: string; pendiente: number; contactado: number; aprobada: number; rechazada: number };

export function totalEmbudo(m: MesEmbudo): number {
  return m.pendiente + m.contactado + m.aprobada + m.rechazada;
}

export function normalizarEmbudo(crudo: unknown): MesEmbudo[] | null {
  if (!Array.isArray(crudo)) return null;
  const salida: MesEmbudo[] = [];
  for (const fila of crudo) {
    if (!fila || typeof fila !== "object" || Array.isArray(fila)) continue;
    const r = fila as Record<string, unknown>;
    if (typeof r.mes !== "string" || !/^\d{4}-\d{2}$/.test(r.mes)) continue;
    salida.push({
      mes: r.mes,
      pendiente: numeroSeguro(r.pendiente),
      contactado: numeroSeguro(r.contactado),
      aprobada: numeroSeguro(r.aprobada),
      rechazada: numeroSeguro(r.rechazada),
    });
  }
  return salida;
}

export async function cargarEmbudo(supabase: SupabaseClient, meses = 6): Promise<MesEmbudo[] | null> {
  const { data, error } = await supabase.rpc("admin_embudo_afiliacion", { p_meses: meses });
  if (error) return null;
  return normalizarEmbudo(data);
}

// ---------------------------------------------------------------- D9
export type MetasMes = {
  mes: string;
  /** Día de hoy (1..31) y días que tiene el mes, para el ritmo esperado. */
  dia: number;
  diasMes: number;
  metaAsociados: number | null;
  metaDesembolsos: number | null;
  asociados: number;
  desembolsado: number;
};

function numeroONulo(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = numeroSeguro(v);
  return n > 0 ? n : null;
}

export function normalizarMetas(crudo: unknown): MetasMes | null {
  if (!crudo || typeof crudo !== "object" || Array.isArray(crudo)) return null;
  const r = crudo as Record<string, unknown>;
  if (typeof r.mes !== "string" || !/^\d{4}-\d{2}$/.test(r.mes)) return null;
  const diasMes = Math.max(28, Math.min(31, numeroSeguro(r.dias_mes) || 30));
  return {
    mes: r.mes,
    dia: Math.max(1, Math.min(diasMes, numeroSeguro(r.dia) || 1)),
    diasMes,
    metaAsociados: numeroONulo(r.meta_asociados),
    metaDesembolsos: numeroONulo(r.meta_desembolsos),
    asociados: numeroSeguro(r.asociados),
    desembolsado: numeroSeguro(r.desembolsado),
  };
}

export async function cargarMetas(supabase: SupabaseClient): Promise<MetasMes | null> {
  const { data, error } = await supabase.rpc("admin_metas_mes");
  if (error) return null;
  return normalizarMetas(data);
}

export type AvanceMeta = {
  /** Lo logrado ÷ la meta (puede pasar de 1). */
  avance: number;
  /** Fracción del mes que ya pasó (el ritmo esperado). */
  esperado: number;
  /** «adelante» si va por encima del ritmo, «atras» si va por debajo (con 5 % de margen). */
  estado: "cumplida" | "adelante" | "en_ritmo" | "atras";
};

/** Compara lo logrado con la meta y con lo que se esperaría a este punto del mes. */
export function avanceMeta(logrado: number, meta: number, dia: number, diasMes: number): AvanceMeta {
  const avance = meta > 0 ? logrado / meta : 0;
  const esperado = Math.min(1, Math.max(0, dia / diasMes));
  const estado = avance >= 1 ? "cumplida" : avance >= esperado + 0.05 ? "adelante" : avance >= esperado - 0.05 ? "en_ritmo" : "atras";
  return { avance, esperado, estado };
}

// ---------------------------------------------------------------- D10
export type FilaRanking = { asesorId: string; nombre: string; asociadosNuevos: number; creditos: number; montoDesembolsado: number };
export type RankingAsesores = { mes: string; asesores: FilaRanking[] };

export function normalizarRanking(crudo: unknown): RankingAsesores | null {
  if (!crudo || typeof crudo !== "object" || Array.isArray(crudo)) return null;
  const r = crudo as Record<string, unknown>;
  if (typeof r.mes !== "string" || !Array.isArray(r.asesores)) return null;
  const asesores: FilaRanking[] = [];
  for (const fila of r.asesores) {
    if (!fila || typeof fila !== "object" || Array.isArray(fila)) continue;
    const f = fila as Record<string, unknown>;
    if (typeof f.asesor_id !== "string") continue;
    asesores.push({
      asesorId: f.asesor_id,
      nombre: typeof f.nombre === "string" && f.nombre.trim() ? f.nombre : "Sin nombre",
      asociadosNuevos: numeroSeguro(f.asociados_nuevos),
      creditos: numeroSeguro(f.creditos),
      montoDesembolsado: numeroSeguro(f.monto_desembolsado),
    });
  }
  return { mes: r.mes, asesores };
}

export async function cargarRanking(supabase: SupabaseClient): Promise<RankingAsesores | null> {
  const { data, error } = await supabase.rpc("admin_ranking_asesores", {});
  if (error) return null;
  return normalizarRanking(data);
}

/** «1.500.000», «$ 1.500.000», «1500000» → 1500000. Vacío → null. NaN si no es un número entero. */
export function leerEnteroPesos(texto: string): number | null {
  const limpio = texto.replace(/[$\s.]/g, "").replace(/,/g, "");
  if (limpio === "") return null;
  return /^\d+$/.test(limpio) ? Number(limpio) : Number.NaN;
}
