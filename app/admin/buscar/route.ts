import { NextResponse, type NextRequest } from "next/server";
import { normalizarResultados } from "@/lib/admin/buscador";
import { exigirAdminOSecretario } from "@/lib/admin/servidor";
import { registrar } from "@/lib/servidor/registro";

/**
 * Resultados del buscador Ctrl+K: GET /admin/buscar?q=…
 * Admin y secretaría (cada uno ve solo lo de su rol: lo decide admin_buscar en la base).
 * Sin caché: trae nombres de asociados.
 */
export async function GET(request: NextRequest) {
  const { supabase } = await exigirAdminOSecretario();
  const q = (request.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 60);
  const cabeceras = { "Cache-Control": "no-store, private", "X-Content-Type-Options": "nosniff" };
  if (q.length < 2) return NextResponse.json({ resultados: [] }, { headers: cabeceras });

  const { data, error } = await supabase.rpc("admin_buscar", { p_texto: q });
  if (error) {
    registrar("error", { evento: "buscador_admin_fallo", codigo: error.code, mensaje: error.message });
    return NextResponse.json({ error: "No pudimos buscar" }, { status: 500, headers: cabeceras });
  }
  return NextResponse.json({ resultados: normalizarResultados(data) }, { headers: cabeceras });
}
