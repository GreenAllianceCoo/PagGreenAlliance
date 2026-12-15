import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * ¿Quien llama es el administrador principal? (pedido de Sebas, 15-dic). El principal
 * puede cambiar correo de ingreso, datos, cédula y fotos de SUS PROPIOS clientes
 * (excepción a RS-01); nunca los suyos. La base lo decide con es_admin_principal()
 * (migración 20261215200000) y vuelve a revisarlo en cada función. Si la función aún
 * no existe o falla, se responde false: queda la regla de siempre.
 */
export async function esAdminPrincipal(supabase: SupabaseClient): Promise<boolean> {
  const { data, error } = await supabase.rpc("es_admin_principal");
  return !error && data === true;
}
