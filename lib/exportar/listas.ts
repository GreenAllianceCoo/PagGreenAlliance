import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { listarSolicitudesAfiliacion, esEstadoAfiliacionValido } from "@/app/admin/afiliaciones/_datos";
import { filtrarAsociados, listarAsociadosConProceso } from "@/lib/admin/asociados";
import { cargarPanelReferidos } from "@/lib/admin/referidos";
import { registrar } from "@/lib/servidor/registro";
import {
  tablaAfiliaciones,
  tablaAsociados,
  tablaCreditos,
  tablaReferidos,
  type FilaCreditoExportar,
  type ListaExportar,
} from "./listasTabla";
import type { TablaExportar } from "./tabla";

const ESTADOS_CREDITO = ["pendiente", "aprobado", "rechazado"] as const;

/** Filtros que respeta cada lista (los mismos de su página). */
export type FiltrosExportar = { q?: string; estado?: string };

export type ResultadoLista =
  | { ok: true; tabla: TablaExportar; filtros: Record<string, string>; detalle: string | null }
  | { ok: false };

/**
 * Carga una lista del admin con los MISMOS loaders y filtros de su página y la
 * deja lista para exportar. Quien llama ya pasó por exigirAdmin().
 * - asociados: `q` (nombre, cédula o asesor), igual que /admin/asociados.
 * - creditos: `estado` (pendiente por defecto), igual que /admin/creditos.
 * - afiliaciones: `estado` (pendiente por defecto), igual que /admin/afiliaciones.
 * - referidos: sin filtros.
 */
export async function cargarListaExportar(
  supabase: SupabaseClient,
  lista: ListaExportar,
  filtros: FiltrosExportar,
): Promise<ResultadoLista> {
  if (lista === "asociados") {
    const q = (filtros.q ?? "").trim().slice(0, 100);
    const { filas, error } = await listarAsociadosConProceso(supabase);
    if (error) return { ok: false };
    return { ok: true, tabla: tablaAsociados(filtrarAsociados(filas, q)), filtros: q ? { q } : {}, detalle: q ? "busqueda" : null };
  }

  if (lista === "afiliaciones") {
    const estado = esEstadoAfiliacionValido(filtros.estado) ? filtros.estado : "pendiente";
    const { filas, error } = await listarSolicitudesAfiliacion(supabase as never, estado);
    if (error) return { ok: false };
    return { ok: true, tabla: tablaAfiliaciones(filas), filtros: { estado }, detalle: estado };
  }

  if (lista === "referidos") {
    const { filas, error } = await cargarPanelReferidos(supabase);
    if (error) return { ok: false };
    return { ok: true, tabla: tablaReferidos(filas), filtros: {}, detalle: null };
  }

  // Créditos: la misma consulta de /admin/creditos, más la tasa y el total de sus RPC de admin.
  const estado = (ESTADOS_CREDITO as readonly string[]).includes(filtros.estado ?? "") ? filtros.estado! : "pendiente";
  const { data, error } = await supabase
    .from("solicitudes_credito")
    .select(
      "id, estado, monto_solicitado, porcentaje_credito, plazo_meses, tipo_credito, convenios:convenio_id(nombre_empresa), grado, fecha_solicitud, fecha_respuesta, fecha_desembolso, motivo_rechazo, perfiles:asociado_id(nombre_completo, cedula, telefono)",
    )
    .eq("estado", estado)
    .order("fecha_solicitud", { ascending: false });
  if (error) {
    registrar("error", { evento: "exportar_creditos_fallo", codigo: error.code, mensaje: error.message });
    return { ok: false };
  }
  type Cruda = {
    id: string;
    estado: string;
    monto_solicitado: number;
    porcentaje_credito: number;
    plazo_meses: number;
    tipo_credito: string;
    convenios: { nombre_empresa: string } | null;
    grado: string;
    fecha_solicitud: string;
    fecha_respuesta: string | null;
    fecha_desembolso: string | null;
    motivo_rechazo: string | null;
    perfiles: { nombre_completo: string; cedula: string; telefono: string | null } | null;
  };
  const crudas = (data ?? []) as unknown as Cruda[];
  const tasas = new Map<string, number>();
  const totales = new Map<string, number>();
  if (crudas.length) {
    const ids = crudas.map((f) => f.id);
    const [t, c] = await Promise.all([
      supabase.rpc("admin_tasas_solicitudes", { p_ids: ids }),
      supabase.rpc("admin_condiciones_solicitudes", { p_ids: ids }),
    ]);
    if (t.error || c.error) {
      registrar("error", { evento: "exportar_creditos_tasas_fallo", mensaje: t.error?.message ?? c.error?.message });
      return { ok: false };
    }
    for (const f of (t.data ?? []) as { id: string; tasa_interes_mensual: number | string }[]) tasas.set(f.id, Number(f.tasa_interes_mensual));
    for (const f of (c.data ?? []) as { id: string; total_a_pagar: number | string | null }[]) {
      if (f.total_a_pagar !== null) totales.set(f.id, Number(f.total_a_pagar));
    }
  }
  const filas: FilaCreditoExportar[] = crudas.map((f) => ({
    nombre: f.perfiles?.nombre_completo ?? null,
    cedula: f.perfiles?.cedula ?? null,
    telefono: f.perfiles?.telefono ?? null,
    grado: f.grado,
    estado: f.estado,
    tipo_credito: f.tipo_credito,
    convenio: f.convenios?.nombre_empresa ?? null,
    monto_solicitado: f.monto_solicitado,
    porcentaje_credito: f.porcentaje_credito,
    plazo_meses: f.plazo_meses,
    tasa_interes_mensual: tasas.get(f.id) ?? null,
    total_a_pagar: totales.get(f.id) ?? null,
    fecha_solicitud: f.fecha_solicitud,
    fecha_respuesta: f.fecha_respuesta,
    fecha_desembolso: f.fecha_desembolso,
    motivo_rechazo: f.motivo_rechazo,
  }));
  return { ok: true, tabla: tablaCreditos(filas), filtros: { estado }, detalle: estado };
}
