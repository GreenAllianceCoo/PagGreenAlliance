import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { esEstadoAfiliacionValido } from "@/app/admin/afiliaciones/_datos";
import { filtrarAsociados, listarAsociadosConProceso } from "@/lib/admin/asociados";
import { filtrarPorGradoYProceso, leerFiltrosAsociados } from "@/lib/admin/filtrosAsociados";
import { cargarPagosDelMes } from "@/lib/admin/pagosMes";
import { cargarPanelReferidos } from "@/lib/admin/referidos";
import { esMesISO } from "@/lib/pagosMes";
import { registrar } from "@/lib/servidor/registro";
import {
  tablaAfiliaciones,
  tablaAsociados,
  tablaCreditos,
  tablaPagos,
  tablaReferidos,
  type FilaCreditoExportar,
  type ListaExportar,
} from "./listasTabla";
import type { TablaExportar } from "./tabla";

const ESTADOS_CREDITO = ["pendiente", "aprobado", "rechazado"] as const;

/** Filtros que respeta cada lista (los mismos de su página). */
export type FiltrosExportar = { q?: string; estado?: string; mes?: string; grado?: string; proceso?: string };

export type ResultadoLista =
  | { ok: true; tabla: TablaExportar; filtros: Record<string, string>; detalle: string | null }
  | { ok: false };

/** Nombres de asesores por id (una sola consulta). Si falla, la columna sale vacía en vez de tumbar la descarga. */
async function nombresPorId(supabase: SupabaseClient, ids: (string | null | undefined)[]): Promise<Map<string, string>> {
  const unicos = [...new Set(ids.filter((x): x is string => !!x))];
  const mapa = new Map<string, string>();
  if (!unicos.length) return mapa;
  const { data, error } = await supabase.from("perfiles").select("id, nombre_completo").in("id", unicos);
  if (error) {
    registrar("error", { evento: "exportar_nombres_asesor_fallo", codigo: error.code, mensaje: error.message });
    return mapa;
  }
  for (const f of (data ?? []) as { id: string; nombre_completo: string | null }[]) {
    if (f.nombre_completo) mapa.set(f.id, f.nombre_completo);
  }
  return mapa;
}

/**
 * Carga una lista del admin con los MISMOS loaders y filtros de su página y la
 * deja lista para exportar. Quien llama ya pasó por exigirAdmin().
 * - asociados: `q` (nombre, cédula o asesor) y `grado` / `proceso` (desde el Resumen), igual que /admin/asociados.
 * - creditos: `estado` (pendiente por defecto), igual que /admin/creditos.
 * - afiliaciones: `estado` (pendiente por defecto), igual que /admin/afiliaciones.
 * - referidos: sin filtros.
 * - pagos: `mes` («2026-12», obligatorio) y `q`, igual que /admin/pagos.
 */
export async function cargarListaExportar(
  supabase: SupabaseClient,
  lista: ListaExportar,
  filtros: FiltrosExportar,
): Promise<ResultadoLista> {
  if (lista === "asociados") {
    const q = (filtros.q ?? "").trim().slice(0, 100);
    // Mismos filtros del Resumen (grado / proceso, solo activos) que la página.
    const extra = leerFiltrosAsociados({ grado: filtros.grado, proceso: filtros.proceso });
    const { filas, error } = await listarAsociadosConProceso(supabase);
    if (error) return { ok: false };
    const aplicados: Record<string, string> = {};
    if (q) aplicados.q = q;
    if (extra.grado) aplicados.grado = extra.grado;
    if (extra.proceso) aplicados.proceso = extra.proceso;
    return {
      ok: true,
      tabla: tablaAsociados(filtrarPorGradoYProceso(filtrarAsociados(filas, q), extra)),
      filtros: aplicados,
      detalle: Object.keys(aplicados).length ? "busqueda" : null,
    };
  }

  if (lista === "afiliaciones") {
    const estado = esEstadoAfiliacionValido(filtros.estado) ? filtros.estado : "pendiente";
    // Mismo filtro y orden de /admin/afiliaciones, más el asesor.
    const { data, error } = await supabase
      .from("solicitudes_afiliacion")
      .select("nombre, cedula, grado, institucion, estado, created_at, asesor_id")
      .eq("estado", estado)
      .order("created_at", { ascending: false });
    if (error) return { ok: false };
    const crudas = (data ?? []) as {
      nombre: string; cedula: string; grado: string | null; institucion: string | null;
      estado: string; created_at: string; asesor_id: string | null;
    }[];
    const asesores = await nombresPorId(supabase, crudas.map((f) => f.asesor_id));
    const filas = crudas.map((f) => ({ ...f, asesor: f.asesor_id ? (asesores.get(f.asesor_id) ?? null) : null }));
    return { ok: true, tabla: tablaAfiliaciones(filas), filtros: { estado }, detalle: estado };
  }

  if (lista === "pagos") {
    if (!filtros.mes || !esMesISO(filtros.mes)) return { ok: false };
    const mes = filtros.mes;
    const q = (filtros.q ?? "").trim().slice(0, 100);
    const resultado = await cargarPagosDelMes(supabase, mes);
    if (!resultado.ok) return { ok: false };
    const ids = new Set(filtrarAsociados(resultado.filas.map((f) => f.asociado), q).map((a) => a.id));
    const filas = resultado.filas.filter((f) => ids.has(f.asociado.id));
    return { ok: true, tabla: tablaPagos(filas, mes), filtros: q ? { mes, q } : { mes }, detalle: mes };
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
      "id, estado, monto_solicitado, porcentaje_credito, plazo_meses, tipo_credito, convenios:convenio_id(nombre_empresa), grado, fecha_solicitud, fecha_respuesta, fecha_desembolso, motivo_rechazo, perfiles:asociado_id(nombre_completo, cedula, telefono, institucion, asesor_id)",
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
    perfiles: { nombre_completo: string; cedula: string; telefono: string | null; institucion: string | null; asesor_id: string | null } | null;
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
  const asesores = await nombresPorId(supabase, crudas.map((f) => f.perfiles?.asesor_id));
  const filas: FilaCreditoExportar[] = crudas.map((f) => ({
    nombre: f.perfiles?.nombre_completo ?? null,
    cedula: f.perfiles?.cedula ?? null,
    telefono: f.perfiles?.telefono ?? null,
    institucion: f.perfiles?.institucion ?? null,
    asesor: f.perfiles?.asesor_id ? (asesores.get(f.perfiles.asesor_id) ?? null) : null,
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
