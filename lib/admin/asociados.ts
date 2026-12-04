import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { formatearFecha } from "@/lib/cuenta";
import { formatearFechaLarga } from "@/lib/fechas";
import { esEstadoProceso, ETIQUETA_ESTADO_PROCESO, type EstadoProceso } from "@/lib/procesoEjecutivo";
import { registrar } from "@/lib/servidor/registro";
import type { TipoCuentaNomina } from "@/lib/afiliacion/entidades";
import { esInstitucion, nombreInstitucion, type CodigoInstitucion } from "@/lib/validaciones/instituciones";

/**
 * Loaders de la sección «Asociados» de /admin (spec-requerimientos-ricardo §6,
 * pieza 3m). Reciben el cliente de `exigirAdmin()` (RLS con la sesión del
 * admin: procesos_ejecutivos e historial solo los lee el admin).
 * `procesos_ejecutivos` tiene dos FK a perfiles (asociado_id y
 * actualizado_por), así que no se embebe: se hacen consultas separadas.
 */

export type FilaAsociadoAdmin = {
  id: string;
  nombre: string;
  cedula: string;
  grado: string | null;
  institucion: string | null;
  activo: boolean;
  estadoProceso: EstadoProceso | null;
  /** «Operando» o «Sin iniciar». */
  estadoProcesoTexto: string;
  fechaInicioEmbargo: string | null;
  /** Asesor que lo trajo o al que está asignado (null = sin asesor). */
  asesorId: string | null;
  asesorNombre: string | null;
};

/** Búsqueda de /admin/asociados (`?q=`): por nombre, asesor o dígitos de la cédula. La usa también la exportación. */
export function filtrarAsociados(filas: FilaAsociadoAdmin[], q: string): FilaAsociadoAdmin[] {
  const texto = q.trim().toLowerCase();
  if (!texto) return filas;
  const digitos = texto.replace(/\D/g, "");
  return filas.filter(
    (f) =>
      f.nombre.toLowerCase().includes(texto) ||
      (f.asesorNombre ?? "").toLowerCase().includes(texto) ||
      (digitos !== "" && f.cedula.includes(digitos)),
  );
}

/** Lista de asociados (rol asociado) con el estado de su proceso. */
export async function listarAsociadosConProceso(
  supabase: SupabaseClient,
): Promise<{ filas: FilaAsociadoAdmin[]; error: boolean }> {
  const { data: perfiles, error } = await supabase
    .from("perfiles")
    .select("id, nombre_completo, cedula, grado, institucion, activo, asesor_id")
    .eq("rol", "asociado")
    .is("eliminado_at", null) // los eliminados (anonimizados) no salen en la lista
    .order("nombre_completo");
  if (error) {
    registrar("error", { evento: "admin_asociados_fallo", codigo: error.code, mensaje: error.message });
    return { filas: [], error: true };
  }
  const ids = (perfiles ?? []).map((p) => p.id as string);
  const { data: procesos } = ids.length
    ? await supabase.from("procesos_ejecutivos").select("asociado_id, estado, fecha_inicio_embargo").in("asociado_id", ids)
    : { data: [] };
  const porId = new Map((procesos ?? []).map((p) => [p.asociado_id as string, p]));
  const asesorIds = [...new Set((perfiles ?? []).map((p) => p.asesor_id as string | null).filter(Boolean))] as string[];
  const { data: asesores } = asesorIds.length
    ? await supabase.from("perfiles").select("id, nombre_completo").in("id", asesorIds)
    : { data: [] };
  const nombreAsesor = new Map((asesores ?? []).map((a) => [a.id as string, a.nombre_completo as string]));

  return {
    error: false,
    filas: (perfiles ?? []).map((p) => {
      const proceso = porId.get(p.id as string);
      const estado = esEstadoProceso(proceso?.estado) ? proceso.estado : null;
      return {
        id: p.id as string,
        nombre: p.nombre_completo as string,
        cedula: p.cedula as string,
        grado: (p.grado as string | null) ?? null,
        institucion: nombreInstitucion(p.institucion),
        activo: p.activo !== false,
        estadoProceso: estado,
        estadoProcesoTexto: estado ? ETIQUETA_ESTADO_PROCESO[estado] : "Sin iniciar",
        fechaInicioEmbargo: (proceso?.fecha_inicio_embargo as string | null) ?? null,
        asesorId: (p.asesor_id as string | null) ?? null,
        asesorNombre: p.asesor_id ? (nombreAsesor.get(p.asesor_id as string) ?? null) : null,
      };
    }),
  };
}

export type CambioProceso = {
  id: number;
  estadoAnterior: string | null;
  estadoNuevo: string;
  fechaInicioEmbargoTexto: string | null;
  adminNombre: string | null;
  /** «23 sept» (hora de Colombia). */
  cuando: string | undefined;
  creadoEl: string;
};

export type DetalleProcesoAsociado = {
  asociado: {
    id: string;
    nombre: string;
    cedula: string;
    grado: string | null;
    institucion: string | null;
    /** Asesor del asociado (RS-01: si es el admin en sesión, no puede cambiar el proceso). */
    asesorId: string | null;
    /** Nombre del asesor (null = sin asesor). */
    asesorNombre: string | null;
    /** §12.6: false = dado de baja. */
    activo: boolean;
    /** Rol del perfil: solo los asociados se eliminan desde la ficha. */
    rol: string;
    /** true = ya se eliminó (anonimizó): queda solo el registro con sus cifras. */
    eliminado: boolean;
  };
  estado: EstadoProceso | null;
  fechaInicioEmbargo: string | null;
  historial: CambioProceso[];
  /** §13.2: true si la última solicitud está rechazada y aún no se habilitó. */
  puedeHabilitarCredito: boolean;
};

/** Detalle del proceso de un asociado + historial (más reciente primero). null si no existe. */
export async function cargarDetalleProceso(
  supabase: SupabaseClient,
  asociadoId: string,
  /** El secretario no habilita créditos: no se consulta el historial de solicitudes (solo lo lee el admin). */
  opciones: { incluirHabilitar?: boolean } = {},
): Promise<DetalleProcesoAsociado | null> {
  const [{ data: perfil }, { data: proceso }, { data: historial }, { data: ultimas }] = await Promise.all([
    supabase.from("perfiles").select("id, nombre_completo, cedula, grado, institucion, asesor_id, activo, rol, eliminado_at").eq("id", asociadoId).maybeSingle(),
    supabase.from("procesos_ejecutivos").select("estado, fecha_inicio_embargo").eq("asociado_id", asociadoId).maybeSingle(),
    supabase
      .from("historial_proceso_ejecutivo")
      .select("id, estado_anterior, estado_nuevo, fecha_inicio_embargo, admin_id, created_at")
      .eq("asociado_id", asociadoId)
      .order("created_at", { ascending: false })
      .limit(100),
    supabase
      .from("solicitudes_credito")
      .select("id, estado")
      .eq("asociado_id", asociadoId)
      .order("fecha_solicitud", { ascending: false })
      .limit(1),
  ]);
  if (!perfil) return null;

  const { data: asesorPerfil } = perfil.asesor_id
    ? await supabase.from("perfiles").select("nombre_completo").eq("id", perfil.asesor_id as string).maybeSingle()
    : { data: null };

  // §13.2: ¿la última está rechazada y sin habilitar? (el historial solo lo lee el admin)
  const ultima = ultimas?.[0] as { id: string; estado: string } | undefined;
  let puedeHabilitarCredito = false;
  if (opciones.incluirHabilitar !== false && ultima?.estado === "rechazado") {
    const { data: habilitada } = await supabase
      .from("historial_solicitudes")
      .select("id")
      .eq("entidad_id", ultima.id)
      .eq("accion", "credito_habilitado")
      .limit(1);
    puedeHabilitarCredito = !habilitada || habilitada.length === 0;
  }

  const adminIds = [...new Set((historial ?? []).map((h) => h.admin_id as string | null).filter(Boolean))] as string[];
  const { data: admins } = adminIds.length
    ? await supabase.from("perfiles").select("id, nombre_completo").in("id", adminIds)
    : { data: [] };
  const nombreAdmin = new Map((admins ?? []).map((a) => [a.id as string, a.nombre_completo as string]));

  const etiqueta = (valor: unknown) => (esEstadoProceso(valor) ? ETIQUETA_ESTADO_PROCESO[valor] : null);

  return {
    asociado: {
      id: perfil.id as string,
      nombre: perfil.nombre_completo as string,
      cedula: perfil.cedula as string,
      grado: (perfil.grado as string | null) ?? null,
      institucion: nombreInstitucion(perfil.institucion),
      asesorId: (perfil.asesor_id as string | null) ?? null,
      asesorNombre: (asesorPerfil?.nombre_completo as string | null | undefined) ?? null,
      activo: perfil.activo !== false,
      rol: String(perfil.rol),
      eliminado: Boolean(perfil.eliminado_at),
    },
    estado: esEstadoProceso(proceso?.estado) ? proceso.estado : null,
    fechaInicioEmbargo: (proceso?.fecha_inicio_embargo as string | null) ?? null,
    puedeHabilitarCredito,
    historial: (historial ?? []).map((h) => ({
      id: Number(h.id),
      estadoAnterior: etiqueta(h.estado_anterior),
      estadoNuevo: etiqueta(h.estado_nuevo) ?? String(h.estado_nuevo),
      fechaInicioEmbargoTexto: h.fecha_inicio_embargo ? formatearFechaLarga(h.fecha_inicio_embargo as string) : null,
      adminNombre: h.admin_id ? (nombreAdmin.get(h.admin_id as string) ?? null) : null,
      cuando: formatearFecha(h.created_at as string),
      creadoEl: h.created_at as string,
    })),
  };
}

/** Datos que el admin puede corregir desde la ficha («Editar datos»). */
export type DatosEditablesAsociado = {
  nombre: string;
  telefono: string | null;
  /** Código de la institución (define el dominio del correo institucional). */
  institucion: CodigoInstitucion | null;
  correoInstitucional: string | null;
  nominaEntidad: string | null;
  nominaTipo: TipoCuentaNomina | null;
  nominaNumero: string | null;
};

/** Lee los datos editables de un asociado (solo con la sesión del admin: RLS). null si no existe. */
export async function cargarDatosEditablesAsociado(
  supabase: SupabaseClient,
  asociadoId: string,
): Promise<DatosEditablesAsociado | null> {
  const { data, error } = await supabase
    .from("perfiles")
    .select("nombre_completo, telefono, institucion, correo_institucional, nomina_entidad, nomina_tipo, nomina_numero")
    .eq("id", asociadoId)
    .maybeSingle();
  if (error) {
    registrar("error", { evento: "admin_datos_asociado_lectura_fallo", codigo: error.code, mensaje: error.message });
    return null;
  }
  if (!data) return null;
  return {
    nombre: data.nombre_completo as string,
    telefono: (data.telefono as string | null) ?? null,
    institucion: esInstitucion(data.institucion) ? data.institucion : null,
    correoInstitucional: (data.correo_institucional as string | null) ?? null,
    nominaEntidad: (data.nomina_entidad as string | null) ?? null,
    nominaTipo: (data.nomina_tipo as TipoCuentaNomina | null) ?? null,
    nominaNumero: (data.nomina_numero as string | null) ?? null,
  };
}
