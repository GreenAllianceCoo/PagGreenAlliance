import "server-only";
import { registrar } from "@/lib/servidor/registro";
import { crearClienteAdmin } from "@/lib/supabase/admin";
import type { createClient } from "@/lib/supabase/server";
import { formatoCodigoValido, normalizarCodigoReferido } from "./codigo";

type Cliente = Awaited<ReturnType<typeof createClient>>;

export type ProgramaReferidos = { activo: boolean; meta: number; monto: number };

/** Programa por defecto si la migración todavía no está aplicada: apagado (no se muestra nada). */
const PROGRAMA_APAGADO: ProgramaReferidos = { activo: false, meta: 5, monto: 500000 };

/** Encendido/apagado, meta y monto (public.estado_programa_referidos(), datos públicos). */
export async function cargarProgramaReferidos(cliente?: Cliente): Promise<ProgramaReferidos> {
  const supabase = cliente ?? crearClienteAdmin();
  const { data, error } = await supabase.rpc("estado_programa_referidos").maybeSingle();
  if (error || !data) {
    if (error) registrar("warn", { evento: "referidos_programa_fallo", codigo: error.code, mensaje: error.message });
    return PROGRAMA_APAGADO;
  }
  const fila = data as { activo: boolean; meta: number; monto: number };
  return { activo: Boolean(fila.activo), meta: Number(fila.meta), monto: Number(fila.monto) };
}

export type MiCodigoReferido = {
  codigo: string;
  personalizado: boolean;
  programaActivo: boolean;
  meta: number;
  monto: number;
  validos: number;
  enProceso: number;
  bonoEstado: "por_revisar" | "verificado" | "pagado" | "anulado" | null;
  bonoMonto: number | null;
};

/** Código y avance del asociado en sesión (lo crea la primera vez). null si no puede tener código o falla. */
export async function cargarMiCodigoReferido(supabase: Cliente): Promise<MiCodigoReferido | null> {
  const { data, error } = await supabase.rpc("mi_codigo_referido").maybeSingle();
  if (error) {
    registrar("warn", { evento: "referidos_mi_codigo_fallo", codigo: error.code, mensaje: error.message });
    return null;
  }
  if (!data) return null;
  const f = data as {
    codigo: string;
    personalizado: boolean;
    programa_activo: boolean;
    meta: number;
    monto: number;
    referidos_validos: number;
    referidos_en_proceso: number;
    bono_estado: MiCodigoReferido["bonoEstado"];
    bono_monto: number | null;
  };
  return {
    codigo: f.codigo,
    personalizado: f.personalizado,
    programaActivo: f.programa_activo,
    meta: f.meta,
    monto: f.monto,
    validos: f.referidos_validos,
    enProceso: f.referidos_en_proceso,
    bonoEstado: f.bono_estado,
    bonoMonto: f.bono_monto,
  };
}

export type Referente = { asociadoId: string; cedula: string; codigo: string };

/**
 * Dueño vigente de un código (service role: public.referente_de_codigo()).
 * null si el código no existe, ya no funciona o su dueño no puede referir.
 */
export async function buscarReferente(codigoEscrito: string): Promise<Referente | null> {
  const codigo = normalizarCodigoReferido(codigoEscrito);
  if (!formatoCodigoValido(codigo)) return null;
  const { data, error } = await crearClienteAdmin().rpc("referente_de_codigo", { p_codigo: codigo }).maybeSingle();
  if (error) {
    registrar("error", { evento: "referidos_buscar_referente_fallo", codigo: error.code, mensaje: error.message });
    throw new Error("referente");
  }
  if (!data) return null;
  const f = data as { asociado_id: string; cedula: string; codigo: string };
  return { asociadoId: f.asociado_id, cedula: f.cedula, codigo: f.codigo };
}
