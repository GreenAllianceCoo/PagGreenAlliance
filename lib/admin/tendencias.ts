// Gráficas de tendencia del Resumen del admin (función 3 del plan aprobado).
// Series por mes que calcula la base con `admin_tendencias_resumen()`
// (migración 20261209000000). Solo conteos y sumas, sin datos personales.
// Sin `server-only` a propósito: recibe el cliente por parámetro y se prueba sin Supabase.
import type { SupabaseClient } from "@supabase/supabase-js";
import { numeroSeguro } from "@/lib/admin/metricas";

export type MesTendencia = {
  /** 'AAAA-MM' en hora de Bogotá. */
  mes: string;
  afiliaciones: number;
  nuevosAsociados: number;
  montoSolicitado: number;
  montoAprobado: number;
  montoDesembolsado: number;
};

const MESES_CORTOS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sept", "oct", "nov", "dic"] as const;
const MESES_LARGOS = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
] as const;

function partesMes(mes: string): { anio: number; indice: number } | null {
  const m = /^(\d{4})-(\d{2})$/.exec(mes);
  if (!m) return null;
  const indice = Number(m[2]) - 1;
  if (indice < 0 || indice > 11) return null;
  return { anio: Number(m[1]), indice };
}

/** «ene», «feb»… para el eje. */
export function mesCorto(mes: string): string {
  const p = partesMes(mes);
  return p ? MESES_CORTOS[p.indice] : mes;
}

/** «enero de 2026» para la ayuda y la tabla. */
export function mesLargo(mes: string): string {
  const p = partesMes(mes);
  return p ? `${MESES_LARGOS[p.indice]} de ${p.anio}` : mes;
}

/** «Enero de 2026» (solo la primera letra en mayúscula; `capitalize` de CSS pondría «De»). */
export function mesTitulo(mes: string): string {
  const t = mesLargo(mes);
  return t.charAt(0).toUpperCase() + t.slice(1);
}

/** Pesos en corto para el eje: «$ 1,2 M», «$ 850 mil», «$ 0». */
export function pesosCorto(valor: number): string {
  const n = Math.max(0, Math.round(valor));
  if (n >= 1_000_000) {
    const millones = n / 1_000_000;
    const texto = millones >= 100 ? Math.round(millones).toLocaleString("es-CO")
      : millones.toLocaleString("es-CO", { maximumFractionDigits: 1 });
    return `$ ${texto} M`;
  }
  if (n >= 1_000) return `$ ${Math.round(n / 1_000).toLocaleString("es-CO")} mil`;
  return `$ ${n.toLocaleString("es-CO")}`;
}

/**
 * Tope «redondo» del eje para que las 3 líneas guía caigan en cifras limpias
 * (1, 2, 2,5, 5 × 10^k). Siempre ≥ el máximo y > 0.
 */
export function topeEje(maximo: number): number {
  if (!Number.isFinite(maximo) || maximo <= 0) return 1;
  const potencia = 10 ** Math.floor(Math.log10(maximo));
  for (const paso of [1, 2, 2.5, 5, 10]) {
    if (paso * potencia >= maximo) return paso * potencia;
  }
  return 10 * potencia;
}

/** Convierte el jsonb de la RPC. Cualquier cosa que no sea un arreglo => null. */
export function normalizarTendencias(crudo: unknown): MesTendencia[] | null {
  if (!Array.isArray(crudo)) return null;
  const salida: MesTendencia[] = [];
  for (const fila of crudo) {
    if (!fila || typeof fila !== "object" || Array.isArray(fila)) continue;
    const r = fila as Record<string, unknown>;
    if (typeof r.mes !== "string" || !partesMes(r.mes)) continue;
    salida.push({
      mes: r.mes,
      afiliaciones: numeroSeguro(r.afiliaciones),
      nuevosAsociados: numeroSeguro(r.nuevos_asociados),
      montoSolicitado: numeroSeguro(r.monto_solicitado),
      montoAprobado: numeroSeguro(r.monto_aprobado),
      montoDesembolsado: numeroSeguro(r.monto_desembolsado),
    });
  }
  return salida;
}

/** Usa el cliente de SESIÓN (nunca service role). null si no tiene permiso, falta la migración o falla. */
export async function cargarTendencias(supabase: SupabaseClient, meses = 12): Promise<MesTendencia[] | null> {
  const { data, error } = await supabase.rpc("admin_tendencias_resumen", { p_meses: meses });
  if (error) return null;
  return normalizarTendencias(data);
}

// ---------------------------------------------------------------------------
// Tablero interactivo (dic-2026): comparaciones y periodos. Funciones puras.
// ---------------------------------------------------------------------------

/** Periodos que se pueden elegir en el Resumen (meses hacia atrás, incluido el mes en curso). */
export const PERIODOS_TENDENCIA = [3, 6, 12, 24] as const;
export type PeriodoTendencia = (typeof PERIODOS_TENDENCIA)[number];

/** Cuántos meses se le piden a la base: 24, para poder comparar con el mismo mes del año pasado. */
export const MESES_CARGADOS = 24;

/**
 * Conversión de afiliación del mes: asociados nuevos ÷ solicitudes recibidas.
 * null si no hubo solicitudes (no se puede dividir). Puede pasar de 1 porque
 * una solicitud de un mes se puede aprobar al mes siguiente.
 */
export function conversionAfiliacion(m: Pick<MesTendencia, "afiliaciones" | "nuevosAsociados">): number | null {
  return m.afiliaciones > 0 ? m.nuevosAsociados / m.afiliaciones : null;
}

export type Variacion = {
  /** actual − anterior. */
  diferencia: number;
  /** Cambio relativo (0,25 = +25 %). null si el anterior es 0 (no hay base para el porcentaje). */
  relativa: number | null;
};

/** Compara dos cifras. null si falta alguna de las dos. */
export function variacion(actual: number | null | undefined, anterior: number | null | undefined): Variacion | null {
  if (actual == null || anterior == null || !Number.isFinite(actual) || !Number.isFinite(anterior)) return null;
  const diferencia = actual - anterior;
  return { diferencia, relativa: anterior > 0 ? diferencia / anterior : null };
}

/** 'AAAA-MM' de hace `n` meses respecto a `mes`. */
export function mesAnterior(mes: string, n = 1): string | null {
  const p = partesMes(mes);
  if (!p) return null;
  const total = p.anio * 12 + p.indice - n;
  const anio = Math.floor(total / 12);
  const indice = total - anio * 12;
  return `${anio}-${String(indice + 1).padStart(2, "0")}`;
}

/** Busca un mes en la serie. */
export function buscarMes(meses: MesTendencia[], mes: string | null): MesTendencia | null {
  if (!mes) return null;
  return meses.find((m) => m.mes === mes) ?? null;
}

/** Los últimos `periodo` meses de la serie (la serie viene en orden, del más viejo al mes en curso). */
export function recortarPeriodo(meses: MesTendencia[], periodo: number): MesTendencia[] {
  return periodo >= meses.length ? meses : meses.slice(meses.length - periodo);
}

/** «25 %» (sin decimales). */
export function porcentaje(valor: number): string {
  return `${Math.round(valor * 100).toLocaleString("es-CO")} %`;
}
