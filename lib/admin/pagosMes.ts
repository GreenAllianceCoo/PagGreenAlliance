import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { listarAsociadosConProceso, type FilaAsociadoAdmin } from "@/lib/admin/asociados";
import { registrar } from "@/lib/servidor/registro";
import type { PagoMesAdmin } from "@/lib/pagosMes";

/**
 * Loaders del «Pago del mes» (migración 20261211000000). Reciben el cliente
 * de exigirAdmin(): pagos_mes solo la lee el admin (RLS).
 */

const COLUMNAS =
  "id, asociado_id, mes, monto_recibido, descuento_banco, porcentaje_cooperativa, descuento_cooperativa, valor_asociado, fecha_aviso, fecha_entrega, nota, created_at, actualizado_at, registrado_por, actualizado_por";

type FilaCruda = {
  id: string;
  asociado_id: string;
  mes: string;
  monto_recibido: number | string;
  descuento_banco: number | string;
  porcentaje_cooperativa: number | string;
  descuento_cooperativa: number | string;
  valor_asociado: number | string;
  fecha_aviso: string;
  fecha_entrega: string;
  nota: string | null;
  created_at: string;
  actualizado_at: string | null;
  registrado_por: string | null;
  actualizado_por: string | null;
};

/** La tabla aún no existe en la base (migración sin aplicar). */
function esSinMigracion(codigo: string | undefined) {
  return codigo === "42P01" || codigo === "PGRST205";
}

async function nombresEquipo(supabase: SupabaseClient, ids: (string | null)[]): Promise<Map<string, string>> {
  const unicos = [...new Set(ids.filter((x): x is string => !!x))];
  const mapa = new Map<string, string>();
  if (!unicos.length) return mapa;
  const { data } = await supabase.from("perfiles").select("id, nombre_completo").in("id", unicos);
  for (const f of (data ?? []) as { id: string; nombre_completo: string | null }[]) {
    if (f.nombre_completo) mapa.set(f.id, f.nombre_completo);
  }
  return mapa;
}

function aVista(f: FilaCruda, nombres: Map<string, string>): PagoMesAdmin {
  return {
    id: f.id,
    asociadoId: f.asociado_id,
    mes: f.mes.slice(0, 7),
    montoRecibido: Number(f.monto_recibido),
    descuentoBanco: Number(f.descuento_banco),
    porcentajeCooperativa: Number(f.porcentaje_cooperativa),
    descuentoCooperativa: Number(f.descuento_cooperativa),
    valorAsociado: Number(f.valor_asociado),
    fechaAviso: f.fecha_aviso,
    fechaEntrega: f.fecha_entrega,
    nota: f.nota,
    registradoPor: f.registrado_por ? (nombres.get(f.registrado_por) ?? null) : null,
    corregidoPor: f.actualizado_por ? (nombres.get(f.actualizado_por) ?? null) : null,
  };
}

export type ResultadoPagos = { ok: true; pagos: PagoMesAdmin[] } | { ok: false; sinMigracion: boolean };

/** Pagos de un asociado, del mes más reciente al más viejo (ficha del asociado). */
export async function cargarPagosDeAsociado(supabase: SupabaseClient, asociadoId: string): Promise<ResultadoPagos> {
  const { data, error } = await supabase
    .from("pagos_mes")
    .select(COLUMNAS)
    .eq("asociado_id", asociadoId)
    .order("mes", { ascending: false })
    .limit(36);
  if (error) {
    if (!esSinMigracion(error.code)) registrar("error", { evento: "pagos_mes_asociado_fallo", codigo: error.code, mensaje: error.message });
    return { ok: false, sinMigracion: esSinMigracion(error.code) };
  }
  const filas = (data ?? []) as FilaCruda[];
  const nombres = await nombresEquipo(supabase, filas.flatMap((f) => [f.registrado_por, f.actualizado_por]));
  return { ok: true, pagos: filas.map((f) => aVista(f, nombres)) };
}

export type FilaPagoDelMes = { asociado: FilaAsociadoAdmin; pago: PagoMesAdmin | null };

export type ResultadoMes =
  | { ok: true; filas: FilaPagoDelMes[] }
  | { ok: false; sinMigracion: boolean };

/**
 * Todos los asociados con su pago de `mes` («2026-12»), o null si aún no se registra.
 * Salen los activos con el proceso en «Operando» (pedido de Sebas, 11-dic) y cualquiera
 * que ya tenga pago ese mes (para no esconder un pago hecho).
 */
export async function cargarPagosDelMes(supabase: SupabaseClient, mes: string): Promise<ResultadoMes> {
  const [{ filas: asociados, error: errorAsociados }, pagosRes] = await Promise.all([
    listarAsociadosConProceso(supabase),
    supabase.from("pagos_mes").select(COLUMNAS).eq("mes", `${mes}-01`),
  ]);
  if (pagosRes.error) {
    const sinMigracion = esSinMigracion(pagosRes.error.code);
    if (!sinMigracion) registrar("error", { evento: "pagos_mes_lista_fallo", codigo: pagosRes.error.code, mensaje: pagosRes.error.message });
    return { ok: false, sinMigracion };
  }
  if (errorAsociados) return { ok: false, sinMigracion: false };
  const crudas = (pagosRes.data ?? []) as FilaCruda[];
  const nombres = await nombresEquipo(supabase, crudas.flatMap((f) => [f.registrado_por, f.actualizado_por]));
  const porAsociado = new Map(crudas.map((f) => [f.asociado_id, aVista(f, nombres)]));
  const filas = asociados
    .filter((a) => (a.activo && a.estadoProceso === "operando") || porAsociado.has(a.id))
    .map((a) => ({ asociado: a, pago: porAsociado.get(a.id) ?? null }));
  return { ok: true, filas };
}
