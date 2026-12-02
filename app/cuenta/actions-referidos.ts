"use server";

/**
 * «Personalizar mi código de referido» en /cuenta (pedido de Sebas,
 * 2026-12-02). Una sola vez; lo decide public.personalizar_codigo_referido()
 * con la sesión del asociado (el código anterior deja de funcionar).
 */
import { revalidatePath } from "next/cache";
import { asociadoActivo } from "@/lib/asociado/activo";
import { MENSAJE_CUENTA_INACTIVA } from "@/lib/asociado/inactivo";
import {
  MENSAJES_PERSONALIZAR,
  normalizarCodigoReferido,
  revisarCodigoPersonalizado,
  type ResultadoPersonalizar,
} from "@/lib/referidos/codigo";
import { dentroDelLimite } from "@/lib/servidor/limite";
import { registrar } from "@/lib/servidor/registro";
import { createClient } from "@/lib/supabase/server";
import { textoDe } from "@/lib/validaciones/comunes";

export type EstadoPersonalizar = { error?: string; codigo?: string };

export async function personalizarCodigoReferido(
  _previo: EstadoPersonalizar,
  formData: FormData,
): Promise<EstadoPersonalizar> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Tu sesión venció. Vuelve a ingresar." };
  if (!(await asociadoActivo(supabase, user.id))) return { error: MENSAJE_CUENTA_INACTIVA };

  const escrito = textoDe(formData, "codigo");
  const aviso = revisarCodigoPersonalizado(escrito);
  if (aviso) return { error: aviso };
  if (!(await dentroDelLimite("referido-personalizar", user.id, 15, 60 * 60))) {
    return { error: "Probaste muchos códigos seguidos. Intenta de nuevo en una hora." };
  }

  const codigo = normalizarCodigoReferido(escrito);
  const { data, error } = await supabase.rpc("personalizar_codigo_referido", { p_codigo: codigo });
  if (error) {
    registrar("error", { evento: "referido_personalizar_fallo", codigo: error.code, mensaje: error.message });
    return { error: "No pudimos guardar tu código. Intenta de nuevo." };
  }
  const resultado = data as ResultadoPersonalizar;
  if (resultado !== "ok") return { error: MENSAJES_PERSONALIZAR[resultado] ?? "No pudimos guardar tu código." };

  revalidatePath("/cuenta");
  revalidatePath("/cuenta/carne");
  return { codigo };
}
