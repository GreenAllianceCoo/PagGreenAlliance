import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { registrar } from "@/lib/servidor/registro";
import { FILAS_REGISTRO, type FiltrosRegistro } from "@/lib/validaciones/registroCambios";
import { vistaRegistroCambio, type FilaRegistroCambio, type VistaRegistroCambio } from "./registroCambiosTexto";

/**
 * «Registro de cambios» (solo admin): una página de public.admin_registro_cambios(),
 * ya redactada en español, y el total para paginar.
 */
export async function cargarRegistroCambios(
  supabase: SupabaseClient,
  filtros: FiltrosRegistro,
): Promise<{ cambios: VistaRegistroCambio[]; total: number; error: boolean }> {
  const { data, error } = await supabase.rpc("admin_registro_cambios", {
    p_tabla: filtros.seccion ?? null,
    p_actor: filtros.persona ?? null,
    p_desde: filtros.desde ?? null,
    p_hasta: filtros.hasta ?? null,
    p_limite: FILAS_REGISTRO,
    p_pagina: filtros.pagina,
  });
  if (error) {
    registrar("error", { evento: "admin_registro_cambios_fallo", codigo: error.code, mensaje: error.message });
    return { cambios: [], total: 0, error: true };
  }
  const filas = (data ?? []) as FilaRegistroCambio[];
  return { cambios: filas.map(vistaRegistroCambio), total: Number(filas[0]?.total ?? 0), error: false };
}
