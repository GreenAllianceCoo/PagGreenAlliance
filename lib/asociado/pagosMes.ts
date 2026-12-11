import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { PagoMesAsociado } from "@/lib/pagosMes";
import { registrar } from "@/lib/servidor/registro";

/**
 * Pagos del mes del asociado con su sesión (public.mis_pagos_mes(), migración
 * 20261211000000): solo lo que recibe y la fecha de entrega, más reciente
 * primero. Si la función aún no existe o falla, no se muestra la tarjeta.
 */
export async function cargarMisPagosMes(supabase: SupabaseClient): Promise<PagoMesAsociado[]> {
  const { data, error } = await supabase.rpc("mis_pagos_mes");
  if (error) {
    if (error.code !== "PGRST202") registrar("error", { evento: "mis_pagos_mes_fallo", codigo: error.code, mensaje: error.message });
    return [];
  }
  return ((data ?? []) as { mes: string; valor_asociado: number | string; fecha_entrega: string }[]).map((f) => ({
    mes: f.mes.slice(0, 7),
    valorAsociado: Number(f.valor_asociado),
    fechaEntrega: f.fecha_entrega,
  }));
}
