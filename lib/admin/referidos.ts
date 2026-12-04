import "server-only";
import { registrar } from "@/lib/servidor/registro";
import type { createClient } from "@/lib/supabase/server";

type Cliente = Awaited<ReturnType<typeof createClient>>;

export type EstadoBono = "por_revisar" | "verificado" | "pagado" | "anulado";

export const NOMBRE_ESTADO_BONO: Record<EstadoBono, string> = {
  por_revisar: "Por revisar",
  verificado: "Verificado",
  pagado: "Pagado",
  anulado: "Anulado",
};

export type FilaReferente = {
  asociadoId: string;
  nombre: string;
  cedula: string;
  codigo: string | null;
  personalizado: boolean;
  validos: number;
  enProceso: number;
  bonoEstado: EstadoBono | null;
  bonoMonto: number | null;
  formaPago: string | null;
  nota: string | null;
  alcanzadoAt: string | null;
  pagadoAt: string | null;
};

export type ConfigReferidos = { activo: boolean; meta: number; monto: number };

/** Orden: primero los bonos por revisar, luego verificados, luego por avance. */
const PESO: Record<string, number> = { por_revisar: 0, verificado: 1, sin: 2, pagado: 3, anulado: 4 };

export async function cargarPanelReferidos(supabase: Cliente): Promise<{
  config: ConfigReferidos | null;
  filas: FilaReferente[];
  error: boolean;
}> {
  const [cfg, lista] = await Promise.all([
    supabase.rpc("estado_programa_referidos").maybeSingle(),
    supabase.rpc("admin_referidos"),
  ]);
  if (cfg.error || lista.error) {
    registrar("error", {
      evento: "admin_referidos_carga_fallo",
      mensaje: cfg.error?.message ?? lista.error?.message,
    });
    return { config: null, filas: [], error: true };
  }
  const c = cfg.data as { activo: boolean; meta: number; monto: number } | null;
  const filas = ((lista.data ?? []) as Record<string, unknown>[]).map(
    (f): FilaReferente => ({
      asociadoId: f.asociado_id as string,
      nombre: f.nombre as string,
      cedula: f.cedula as string,
      codigo: (f.codigo as string | null) ?? null,
      personalizado: Boolean(f.personalizado),
      validos: Number(f.referidos_validos ?? 0),
      enProceso: Number(f.referidos_en_proceso ?? 0),
      bonoEstado: (f.bono_estado as EstadoBono | null) ?? null,
      bonoMonto: (f.bono_monto as number | null) ?? null,
      formaPago: (f.forma_pago as string | null) ?? null,
      nota: (f.nota as string | null) ?? null,
      alcanzadoAt: (f.alcanzado_at as string | null) ?? null,
      pagadoAt: (f.pagado_at as string | null) ?? null,
    }),
  );
  filas.sort(
    (a, b) =>
      PESO[a.bonoEstado ?? "sin"] - PESO[b.bonoEstado ?? "sin"] ||
      b.validos - a.validos ||
      b.enProceso - a.enProceso ||
      a.nombre.localeCompare(b.nombre, "es"),
  );
  return { config: c ? { activo: c.activo, meta: c.meta, monto: c.monto } : null, filas, error: false };
}

export type PersonaReferida = {
  id: string;
  tipo: "asociado" | "solicitud";
  nombre: string;
  cedula: string;
  estado: string;
  activo: boolean;
  valido: boolean;
  fecha: string;
};

const NOMBRE_ESTADO: Record<string, string> = {
  sin_proceso: "Sin proceso ejecutivo",
  reparto: "Reparto",
  admitido: "Admitido",
  notificacion: "Notificación",
  sentencia: "Sentencia",
  liquidacion: "Liquidación",
  entrega_titulos: "Entrega de títulos",
  operando: "Operando",
  terminado: "Terminado",
  pendiente: "Solicitud pendiente",
  contactado: "Solicitud: contactado",
};

export function nombreEstadoReferido(estado: string): string {
  return NOMBRE_ESTADO[estado] ?? estado;
}

export async function cargarReferidosDe(supabase: Cliente, asociadoId: string): Promise<PersonaReferida[] | null> {
  const { data, error } = await supabase.rpc("admin_referidos_de", { p_asociado: asociadoId });
  if (error) {
    registrar("error", { evento: "admin_referidos_de_fallo", mensaje: error.message });
    return null;
  }
  return ((data ?? []) as Record<string, unknown>[]).map((f) => ({
    id: f.persona_id as string,
    tipo: f.tipo as "asociado" | "solicitud",
    nombre: f.nombre as string,
    cedula: f.cedula as string,
    estado: f.estado as string,
    activo: Boolean(f.activo),
    valido: Boolean(f.valido),
    fecha: f.fecha as string,
  }));
}

export type ReferidoDeAsociado = {
  codigo: string | null;
  personalizado: boolean;
  puedeReferir: boolean;
  referidoPor: { id: string; nombre: string; codigo: string | null } | null;
  validos: number;
  enProceso: number;
  bonoEstado: EstadoBono | null;
};

/**
 * Programa de referidos en la ficha del asociado (20261204100000:
 * public.admin_referido_de_asociado, que crea el código si aún no existe).
 * «sin_migracion» si la función todavía no está en la base; null si falla.
 */
export async function cargarReferidoDeAsociado(
  supabase: Cliente,
  asociadoId: string,
): Promise<ReferidoDeAsociado | "sin_migracion" | null> {
  const { data, error } = await supabase.rpc("admin_referido_de_asociado", { p_asociado: asociadoId }).maybeSingle();
  if (error) {
    // PGRST202: la función no existe (migración sin aplicar).
    if (error.code === "PGRST202") return "sin_migracion";
    registrar("error", { evento: "admin_referido_de_asociado_fallo", codigo: error.code, mensaje: error.message });
    return null;
  }
  if (!data) return null;
  const f = data as Record<string, unknown>;
  return {
    codigo: (f.codigo as string | null) ?? null,
    personalizado: Boolean(f.personalizado),
    puedeReferir: Boolean(f.puede_referir),
    referidoPor: f.referido_por_id
      ? {
          id: f.referido_por_id as string,
          nombre: (f.referido_por_nombre as string | null) ?? "Asociado",
          codigo: (f.referido_por_codigo as string | null) ?? null,
        }
      : null,
    validos: Number(f.referidos_validos ?? 0),
    enProceso: Number(f.referidos_en_proceso ?? 0),
    bonoEstado: (f.bono_estado as EstadoBono | null) ?? null,
  };
}
