import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { registrar } from "@/lib/servidor/registro";
import { nombreInstitucion } from "@/lib/validaciones/instituciones";

/**
 * Clientes de UN asesor, vistos por el admin (pedido de Sebas, 1-dic-2026):
 * los asociados que tiene asignados y las afiliaciones que refirió y siguen en
 * trámite (pendiente o contactado). Recibe el cliente de `exigirAdmin()`: las
 * consultas pasan por RLS con la sesión del admin.
 */

export type ClienteDeAsesor = {
  tipo: "asociado" | "afiliacion";
  /** perfiles.id o solicitudes_afiliacion.id */
  id: string;
  nombre: string;
  cedula: string;
  grado: string | null;
  institucion: string | null;
  celular: string | null;
  /** «Activo», «Inactivo», «Afiliación pendiente», «Afiliación contactada». */
  estado: string;
  /** «Sin crédito», «En revisión», «Aprobado», «No aprobado» (solo asociados). */
  ultimoCredito: string | null;
};

export type ClientesDeAsesor = {
  asesor: { id: string; nombre: string; cedula: string; rol: string };
  clientes: ClienteDeAsesor[];
  asociados: number;
  enTramite: number;
};

const ETIQUETA_CREDITO: Record<string, string> = {
  pendiente: "En revisión",
  aprobado: "Aprobado",
  rechazado: "No aprobado",
};

/** null = el perfil no existe o no es del equipo (asesor/admin/secretario). */
export async function cargarClientesDeAsesor(
  supabase: SupabaseClient,
  asesorId: string,
): Promise<{ datos: ClientesDeAsesor | null; error: boolean }> {
  if (!/^[0-9a-f-]{36}$/i.test(asesorId)) return { datos: null, error: false };

  const { data: asesor, error: errorAsesor } = await supabase
    .from("perfiles")
    .select("id, nombre_completo, cedula, rol")
    .eq("id", asesorId)
    .in("rol", ["asesor", "admin", "secretario"])
    .maybeSingle();
  if (errorAsesor) {
    registrar("error", { evento: "admin_clientes_asesor_fallo", codigo: errorAsesor.code, mensaje: errorAsesor.message });
    return { datos: null, error: true };
  }
  if (!asesor) return { datos: null, error: false };

  const [{ data: perfiles, error: errorPerfiles }, { data: afiliaciones, error: errorAfiliaciones }] = await Promise.all([
    supabase
      .from("perfiles")
      .select("id, nombre_completo, cedula, grado, institucion, telefono, activo")
      .eq("asesor_id", asesorId)
      .is("eliminado_at", null)
      .order("nombre_completo"),
    supabase
      .from("solicitudes_afiliacion")
      .select("id, nombre, cedula, grado, institucion, celular, estado")
      .eq("asesor_id", asesorId)
      .in("estado", ["pendiente", "contactado"])
      .order("created_at", { ascending: false }),
  ]);
  if (errorPerfiles || errorAfiliaciones) {
    const e = errorPerfiles ?? errorAfiliaciones;
    registrar("error", { evento: "admin_clientes_asesor_fallo", codigo: e?.code, mensaje: e?.message });
    return { datos: null, error: true };
  }

  const ids = (perfiles ?? []).map((p) => p.id as string);
  const { data: creditos } = ids.length
    ? await supabase
        .from("solicitudes_credito")
        .select("asociado_id, estado, fecha_solicitud")
        .in("asociado_id", ids)
        .order("fecha_solicitud", { ascending: false })
    : { data: [] };
  const ultimoPorAsociado = new Map<string, string>();
  for (const c of creditos ?? []) {
    const id = c.asociado_id as string;
    if (!ultimoPorAsociado.has(id)) ultimoPorAsociado.set(id, String(c.estado));
  }

  const asociados: ClienteDeAsesor[] = (perfiles ?? []).map((p) => {
    const credito = ultimoPorAsociado.get(p.id as string);
    return {
      tipo: "asociado",
      id: p.id as string,
      nombre: p.nombre_completo as string,
      cedula: p.cedula as string,
      grado: (p.grado as string | null) ?? null,
      institucion: nombreInstitucion(p.institucion),
      celular: (p.telefono as string | null) ?? null,
      estado: p.activo === false ? "Inactivo" : "Activo",
      ultimoCredito: credito ? (ETIQUETA_CREDITO[credito] ?? credito) : "Sin crédito",
    };
  });

  // Una afiliación ya convertida en asociado no se repite.
  const cedulasAsociados = new Set(asociados.map((a) => a.cedula));
  const enTramite: ClienteDeAsesor[] = (afiliaciones ?? [])
    .filter((a) => !cedulasAsociados.has(a.cedula as string))
    .map((a) => ({
      tipo: "afiliacion",
      id: a.id as string,
      nombre: a.nombre as string,
      cedula: a.cedula as string,
      grado: (a.grado as string | null) ?? null,
      institucion: nombreInstitucion(a.institucion),
      celular: (a.celular as string | null) ?? null,
      estado: a.estado === "contactado" ? "Afiliación contactada" : "Afiliación pendiente",
      ultimoCredito: null,
    }));

  return {
    error: false,
    datos: {
      asesor: {
        id: asesor.id as string,
        nombre: asesor.nombre_completo as string,
        cedula: asesor.cedula as string,
        rol: String(asesor.rol),
      },
      clientes: [...asociados, ...enTramite],
      asociados: asociados.length,
      enTramite: enTramite.length,
    },
  };
}
