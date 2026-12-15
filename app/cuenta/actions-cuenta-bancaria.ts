"use server";

/**
 * «Cambiar cuenta bancaria» de /cuenta/perfil (pedido de Sebas, 15-dic-2026;
 * migración 20261215000000). La RPC `cambiar_mi_cuenta_nomina` hace todo con
 * la sesión del asociado (solo SU fila): valida, guarda, deja antes/después en
 * el historial y crea la alerta para /admin/alertas. Después se avisa por
 * correo a los admins, sin ningún número de cuenta.
 */
import { revalidatePath } from "next/cache";
import { asociadoActivo } from "@/lib/asociado/activo";
import { MENSAJE_CUENTA_INACTIVA } from "@/lib/asociado/inactivo";
import { cuentaPausada, MENSAJE_CUENTA_PAUSADA } from "@/lib/asociado/pausa";
import { avisarAdminsDeAlerta } from "@/lib/correo/alertas";
import { resumenCuentaNomina, type ResumenCuentaNomina } from "@/lib/cuentaNomina";
import { registrar } from "@/lib/servidor/registro";
import { createClient } from "@/lib/supabase/server";
import { erroresPorCampo, textoDe } from "@/lib/validaciones/comunes";
import { esquemaCambioCuenta, type CampoCambioCuenta } from "@/lib/validaciones/perfil";

export type EstadoCambioCuenta = {
  ok?: boolean;
  error?: string;
  errores?: Partial<Record<CampoCambioCuenta, string>>;
  /** La cuenta nueva, sin el número completo, para mostrarla al instante. */
  cuenta?: ResumenCuentaNomina | null;
};

const MENSAJE_GENERICO = "No pudimos cambiar tu cuenta. Intenta de nuevo.";

/** Textos de `raise exception` de cambiar_mi_cuenta_nomina() que ya están listos para mostrar. */
const MENSAJES_DE_LA_BASE = [
  "Esa ya es la cuenta que tienes registrada",
  "El número de cuenta debe tener solo números, entre 6 y 20 dígitos",
  "El número de tu billetera es tu celular: 10 dígitos que empiezan por 3",
  "El nombre de la entidad debe tener entre 2 y 60 caracteres",
  "Tu cuenta está inactiva. Comunícate con la cooperativa.",
];

export async function cambiarCuentaBancaria(
  _previo: EstadoCambioCuenta,
  formData: FormData,
): Promise<EstadoCambioCuenta> {
  const resultado = esquemaCambioCuenta.safeParse({
    nomina_entidad: textoDe(formData, "nomina_entidad"),
    nomina_entidad_otra: textoDe(formData, "nomina_entidad_otra"),
    nomina_tipo: textoDe(formData, "nomina_tipo"),
    nomina_numero: textoDe(formData, "nomina_numero"),
  });
  if (!resultado.success) {
    return { errores: erroresPorCampo<CampoCambioCuenta>(resultado.error) };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Tu sesión venció. Vuelve a ingresar." };
  if (!(await asociadoActivo(supabase, user.id))) return { error: MENSAJE_CUENTA_INACTIVA };
  if (await cuentaPausada(supabase)) return { error: MENSAJE_CUENTA_PAUSADA };

  const { entidad, tipo, numero } = resultado.data;
  const { error } = await supabase.rpc("cambiar_mi_cuenta_nomina", {
    p_entidad: entidad,
    p_tipo: tipo,
    p_numero: numero,
  });
  if (error) {
    const conocido = MENSAJES_DE_LA_BASE.find((m) => error.message?.includes(m));
    if (!conocido) registrar("error", { evento: "cambio_cuenta_fallo", codigo: error.code, mensaje: error.message });
    return { error: conocido ? (conocido.endsWith(".") ? conocido : `${conocido}.`) : MENSAJE_GENERICO };
  }

  const { data: perfil } = await supabase.from("perfiles").select("nombre_completo").eq("id", user.id).single();
  await avisarAdminsDeAlerta({ tipo: "cambio_cuenta", nombreAsociado: perfil?.nombre_completo ?? "Un asociado" });

  revalidatePath("/cuenta/perfil");
  return {
    ok: true,
    cuenta: resumenCuentaNomina({ nomina_entidad: entidad, nomina_tipo: tipo, nomina_numero: numero }),
  };
}
