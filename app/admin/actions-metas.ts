"use server";

import { revalidatePath } from "next/cache";
import { exigirAdmin } from "@/lib/admin/servidor";
import { dentroDelLimite } from "@/lib/servidor/limite";
import { registrar } from "@/lib/servidor/registro";
import { textoDe } from "@/lib/validaciones/comunes";
import { leerEnteroPesos } from "@/lib/admin/tableroExtra";

export type EstadoMetas = { error?: string; mensaje?: string };

/**
 * Mejora D9: el admin pone (o quita) la meta del mes en curso desde el
 * Resumen. Vacíos los dos = quitar la meta. Queda en /admin/registro.
 */
export async function guardarMetaMes(_previo: EstadoMetas, formData: FormData): Promise<EstadoMetas> {
  const { supabase, userId } = await exigirAdmin();
  const mes = textoDe(formData, "mes");
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(mes)) return { error: "El mes no es válido." };
  const asociados = leerEnteroPesos(textoDe(formData, "meta_asociados"));
  const desembolsos = leerEnteroPesos(textoDe(formData, "meta_desembolsos"));
  if (Number.isNaN(asociados) || (asociados !== null && (asociados < 1 || asociados > 100000))) {
    return { error: "La meta de asociados debe ser un número entre 1 y 100.000." };
  }
  if (Number.isNaN(desembolsos) || (desembolsos !== null && (desembolsos < 1 || desembolsos > 100_000_000_000))) {
    return { error: "La meta de desembolsos debe ser un valor en pesos, sin decimales." };
  }
  if (!(await dentroDelLimite("admin-metas-mes", userId, 30, 60 * 60))) {
    return { error: "Hiciste muchos cambios seguidos. Intenta de nuevo más tarde." };
  }
  const { error } = await supabase.rpc("admin_guardar_meta_mes", {
    p_mes: `${mes}-01`,
    p_meta_asociados: asociados,
    p_meta_desembolsos: desembolsos,
  });
  if (error) {
    registrar("error", { evento: "admin_metas_mes_fallo", codigo: error.code, mensaje: error.message });
    return { error: "No pudimos guardar la meta. Intenta de nuevo." };
  }
  registrar("info", { evento: "admin_metas_mes", actor_id: userId, mes });
  revalidatePath("/admin");
  return { mensaje: asociados === null && desembolsos === null ? "Meta quitada." : "Meta guardada." };
}
