"use server";

import { revalidatePath } from "next/cache";
import { exigirAdmin } from "@/lib/admin/servidor";
import { hoyBogota } from "@/lib/fechas";
import { fechaEntregaPago } from "@/lib/pagosMes";
import { registrar } from "@/lib/servidor/registro";
import { erroresPorCampo, textoDe } from "@/lib/validaciones/comunes";
import {
  esquemaBorrarPagoMes,
  esquemaCorregirPagoMes,
  esquemaRegistrarPagoMes,
  leerFormularioPagoMes,
  type CampoCorregirPagoMes,
  type CampoRegistrarPagoMes,
} from "@/lib/validaciones/pagosMes";

/**
 * «Pago del mes» (pedido de Sebas, 11-dic-2026). Solo el admin (exigirAdmin
 * aquí y RLS en pagos_mes). Cada alta, corrección y borrado queda en el
 * registro de cambios por el disparador de la base.
 */

export type EstadoRegistrarPagoMes = {
  errores?: Partial<Record<CampoRegistrarPagoMes, string>>;
  errorGeneral?: string;
  mensaje?: string;
  valores?: ReturnType<typeof leerFormularioPagoMes>;
};

export type EstadoCorregirPagoMes = {
  errores?: Partial<Record<CampoCorregirPagoMes, string>>;
  error?: string;
  mensaje?: string;
};

export type EstadoBorrarPagoMes = { error?: string; mensaje?: string };

const MENSAJE_SIN_MIGRACION = "Falta aplicar en la base la migración 20261211000000 (pagos del mes).";

function refrescar(asociadoId?: string) {
  revalidatePath("/admin/pagos");
  if (asociadoId) revalidatePath(`/admin/asociados/${asociadoId}`);
  revalidatePath("/cuenta");
}

export async function registrarPagoMes(_previo: EstadoRegistrarPagoMes, formData: FormData): Promise<EstadoRegistrarPagoMes> {
  const { supabase } = await exigirAdmin();
  const entrada = leerFormularioPagoMes(formData);
  const resultado = esquemaRegistrarPagoMes.safeParse(entrada);
  if (!resultado.success) {
    return { errores: erroresPorCampo<CampoRegistrarPagoMes>(resultado.error), valores: entrada };
  }
  const datos = resultado.data;

  // El aviso es hoy: la base pone la misma fecha (sellar_pago_mes) y revisa que la entrega cuadre.
  const { error } = await supabase.from("pagos_mes").insert({
    asociado_id: datos.asociadoId,
    mes: `${datos.mes}-01`,
    monto_recibido: datos.monto,
    fecha_aviso: hoyBogota(),
    fecha_entrega: fechaEntregaPago(hoyBogota()),
    nota: datos.nota,
  });
  if (error) {
    if (error.code === "23505") {
      return { errores: { mes: "Este asociado ya tiene el pago de ese mes. Corrígelo en su lista de pagos." }, valores: entrada };
    }
    if (error.code === "42P01" || error.code === "PGRST205") return { errorGeneral: MENSAJE_SIN_MIGRACION, valores: entrada };
    if (error.message?.includes("proceso en Operando")) {
      return { errorGeneral: "Solo se registran pagos de asociados con el proceso ejecutivo en «Operando».", valores: entrada };
    }
    if (error.message?.includes("debe ser para un asociado")) {
      return { errorGeneral: "Solo se registran pagos de asociados.", valores: entrada };
    }
    registrar("error", { evento: "registrar_pago_mes_fallo", codigo: error.code, mensaje: error.message });
    return { errorGeneral: "No pudimos registrar el pago. Intenta de nuevo.", valores: entrada };
  }

  refrescar(datos.asociadoId);
  return { mensaje: "Pago registrado. El asociado ya lo ve en su cuenta." };
}

export async function corregirPagoMes(_previo: EstadoCorregirPagoMes, formData: FormData): Promise<EstadoCorregirPagoMes> {
  const { supabase } = await exigirAdmin();
  const resultado = esquemaCorregirPagoMes.safeParse({
    pagoId: textoDe(formData, "pagoId"),
    monto: textoDe(formData, "monto"),
    nota: textoDe(formData, "nota"),
  });
  if (!resultado.success) return { errores: erroresPorCampo<CampoCorregirPagoMes>(resultado.error) };
  const datos = resultado.data;

  const { data, error } = await supabase
    .from("pagos_mes")
    .update({ monto_recibido: datos.monto, nota: datos.nota })
    .eq("id", datos.pagoId)
    .select("asociado_id")
    .maybeSingle();
  if (error) {
    registrar("error", { evento: "corregir_pago_mes_fallo", codigo: error.code, mensaje: error.message });
    return { error: "No pudimos guardar la corrección. Intenta de nuevo." };
  }
  if (!data) return { error: "Ese pago ya no existe." };

  refrescar(data.asociado_id as string);
  return { mensaje: "Corrección guardada." };
}

export async function borrarPagoMes(_previo: EstadoBorrarPagoMes, formData: FormData): Promise<EstadoBorrarPagoMes> {
  const { supabase } = await exigirAdmin();
  const resultado = esquemaBorrarPagoMes.safeParse({ pagoId: textoDe(formData, "pagoId") });
  if (!resultado.success) return { error: "Pago no válido." };

  const { data, error } = await supabase
    .from("pagos_mes")
    .delete()
    .eq("id", resultado.data.pagoId)
    .select("asociado_id")
    .maybeSingle();
  if (error) {
    registrar("error", { evento: "borrar_pago_mes_fallo", codigo: error.code, mensaje: error.message });
    return { error: "No pudimos borrar el pago. Intenta de nuevo." };
  }
  if (!data) return { error: "Ese pago ya no existe." };

  refrescar(data.asociado_id as string);
  return { mensaje: "Pago borrado." };
}
