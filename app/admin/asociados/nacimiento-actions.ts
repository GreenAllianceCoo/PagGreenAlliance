"use server";

import { revalidatePath } from "next/cache";
import { exigirAdmin } from "@/lib/admin/servidor";
import { esFechaISO } from "@/lib/fechas";
import { registrar } from "@/lib/servidor/registro";
import { textoDe } from "@/lib/validaciones/comunes";

export type EstadoFechaNacimiento = { error?: string; mensaje?: string };

const PATRON_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Textos de admin_fijar_fecha_nacimiento() listos para mostrar. */
const MENSAJES = ["No encontramos al asociado", "La fecha de nacimiento no es válida"];

/**
 * «Fecha de nacimiento» en la ficha del asociado (solo admin), para la alerta de
 * cumpleaños. Llega como día, mes y año por separado (Safari 12 no tiene
 * selector de fecha). Vacío = quitarla. Escribe SOLO por la RPC.
 */
export async function guardarFechaNacimiento(
  _previo: EstadoFechaNacimiento,
  formData: FormData,
): Promise<EstadoFechaNacimiento> {
  const { supabase } = await exigirAdmin();
  const asociadoId = textoDe(formData, "asociadoId");
  if (!PATRON_UUID.test(asociadoId)) return { error: "Falta el asociado." };

  const dia = textoDe(formData, "dia");
  const mes = textoDe(formData, "mes");
  const anio = textoDe(formData, "anio");
  let fecha: string | null = null;
  if (dia || mes || anio) {
    if (!dia || !mes || !anio) return { error: "Elige el día, el mes y el año." };
    fecha = `${anio}-${mes.padStart(2, "0")}-${dia.padStart(2, "0")}`;
    if (!esFechaISO(fecha)) return { error: "Esa fecha no existe. Revisa el día y el mes." };
  }

  const { error } = await supabase.rpc("admin_fijar_fecha_nacimiento", { p_asociado_id: asociadoId, p_fecha: fecha });
  if (error) {
    const conocido = MENSAJES.find((m) => error.message?.includes(m));
    if (!conocido) registrar("error", { evento: "admin_fecha_nacimiento_fallo", codigo: error.code, mensaje: error.message });
    return { error: conocido ? `${conocido}.` : "No pudimos guardar la fecha. Intenta de nuevo." };
  }
  revalidatePath(`/admin/asociados/${asociadoId}`);
  revalidatePath("/admin", "layout");
  return { mensaje: fecha ? "Fecha de nacimiento guardada." : "Fecha de nacimiento quitada." };
}
