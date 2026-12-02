"use server";

import { revalidatePath } from "next/cache";
import { exigirAdmin } from "@/lib/admin/servidor";
import { dentroDelLimite } from "@/lib/servidor/limite";
import { registrar } from "@/lib/servidor/registro";
import { textoDe } from "@/lib/validaciones/comunes";

export type EstadoAccionReferidos = { error?: string; mensaje?: string };

/** Textos de las funciones de la base que se muestran tal cual. */
const MENSAJES_DE_LA_BASE = [
  "La meta debe estar entre 1 y 50 referidos",
  "El monto debe estar entre 0 y 50.000.000",
  "Escriba la forma de pago acordada (3 a 300 caracteres)",
  "La nota del pago debe tener entre 3 y 500 caracteres",
  "Escriba el motivo (3 a 500 caracteres)",
  "Ese cambio de estado no está permitido",
  "Ese asociado no tiene bono de referidos",
  "Nadie cambia un bono a su propio nombre",
];

function mensajeDeError(evento: string, error: { code?: string; message?: string }) {
  const conocido = MENSAJES_DE_LA_BASE.find((m) => error.message?.includes(m));
  if (!conocido) registrar("error", { evento, codigo: error.code, mensaje: error.message });
  return conocido ? `${conocido}.` : "No pudimos guardar el cambio. Intenta de nuevo.";
}

/** «$500.000» o «500000» → 500000. */
function leerMonto(texto: string): number | null {
  const limpio = texto.replace(/[$\s.,]/g, "");
  return /^[0-9]{1,8}$/.test(limpio) ? Number(limpio) : null;
}

/** Encender/apagar el programa y cambiar meta y monto (admin_configurar_referidos). */
export async function configurarReferidos(
  _previo: EstadoAccionReferidos,
  formData: FormData,
): Promise<EstadoAccionReferidos> {
  const { supabase, userId } = await exigirAdmin();
  const activo = formData.get("activo") === "on";
  const meta = Number(textoDe(formData, "meta"));
  const monto = leerMonto(textoDe(formData, "monto"));
  if (!Number.isInteger(meta) || meta < 1 || meta > 50) return { error: "La meta debe estar entre 1 y 50 referidos." };
  if (monto === null || monto > 50_000_000) return { error: "Escriba el monto en pesos, hasta 50.000.000." };
  if (!(await dentroDelLimite("admin-config-referidos", userId, 20, 60 * 60))) {
    return { error: "Hiciste muchos cambios seguidos. Intenta de nuevo más tarde." };
  }

  const { error } = await supabase.rpc("admin_configurar_referidos", { p_activo: activo, p_meta: meta, p_monto: monto });
  if (error) return { error: mensajeDeError("admin_config_referidos_fallo", error) };

  registrar("info", { evento: "admin_config_referidos", actor_id: userId, activo, meta, monto });
  revalidatePath("/admin/referidos");
  return { mensaje: activo ? "Programa de referidos guardado y encendido." : "Programa de referidos apagado." };
}

const ESTADOS = ["verificado", "pagado", "anulado", "por_revisar"] as const;

/** Cambiar el estado de un bono (admin_actualizar_bono_referido). */
export async function actualizarBonoReferido(
  _previo: EstadoAccionReferidos,
  formData: FormData,
): Promise<EstadoAccionReferidos> {
  const { supabase, userId } = await exigirAdmin();
  const asociadoId = textoDe(formData, "asociado_id");
  const estado = textoDe(formData, "estado") as (typeof ESTADOS)[number];
  const texto = textoDe(formData, "texto").replace(/\r\n/g, "\n").trim();
  if (!/^[0-9a-f-]{36}$/i.test(asociadoId) || !ESTADOS.includes(estado)) return { error: "Datos inválidos." };
  if (!(await dentroDelLimite("admin-bono-referido", userId, 40, 60 * 60))) {
    return { error: "Hiciste muchos cambios seguidos. Intenta de nuevo más tarde." };
  }

  const { error } = await supabase.rpc("admin_actualizar_bono_referido", {
    p_asociado: asociadoId,
    p_estado: estado,
    p_texto: texto || null,
  });
  if (error) return { error: mensajeDeError("admin_bono_referido_fallo", error) };

  registrar("info", { evento: "admin_bono_referido", actor_id: userId, asociado_id: asociadoId, estado });
  revalidatePath("/admin/referidos");
  revalidatePath(`/admin/referidos/${asociadoId}`);
  const mensajes: Record<(typeof ESTADOS)[number], string> = {
    verificado: "Bono verificado con la forma de pago acordada.",
    pagado: "Bono marcado como pagado.",
    anulado: "Bono anulado.",
    por_revisar: "Bono reabierto para revisión.",
  };
  return { mensaje: mensajes[estado] };
}
