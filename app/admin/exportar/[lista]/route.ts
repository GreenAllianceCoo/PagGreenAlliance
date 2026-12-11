import { NextResponse, type NextRequest } from "next/server";
import { exigirAdmin } from "@/lib/admin/servidor";
import { tablaACsv } from "@/lib/exportar/csv";
import { cargarListaExportar } from "@/lib/exportar/listas";
import { LISTAS_EXPORTAR, TITULO_LISTA, lineasEncabezado, nombreArchivo, type ListaExportar } from "@/lib/exportar/listasTabla";
import { tablaAXlsx } from "@/lib/exportar/xlsx";
import { formatearFechaLarga, hoyBogota } from "@/lib/fechas";
import { registrar } from "@/lib/servidor/registro";

/**
 * Descarga de una lista del admin en Excel (.xlsx) o CSV (plan aprobado por
 * Sebas el 4-dic, función 2): /admin/exportar/asociados?formato=xlsx&q=…
 *
 * - Solo admin (exigirAdmin: el secretario y cualquier otro rol se redirigen).
 * - Trae lo mismo que la página, con sus mismos filtros (lib/exportar/listas.ts).
 * - ANTES de entregar el archivo deja la descarga en el registro de cambios
 *   (admin_registrar_exportacion: lista, formato, filtros y número de filas,
 *   sin datos de las filas). Si no se puede registrar, NO hay descarga.
 * - Sin caché: el archivo tiene datos personales.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ lista: string }> }) {
  const { supabase, nombre } = await exigirAdmin();
  const { lista } = await params;
  if (!(LISTAS_EXPORTAR as readonly string[]).includes(lista)) {
    return new NextResponse("Lista no encontrada", { status: 404 });
  }
  const busqueda = request.nextUrl.searchParams;
  const formato = busqueda.get("formato") === "csv" ? "csv" : "xlsx";
  const resultado = await cargarListaExportar(supabase, lista as ListaExportar, {
    q: busqueda.get("q") ?? undefined,
    estado: busqueda.get("estado") ?? undefined,
    mes: busqueda.get("mes") ?? undefined,
    grado: busqueda.get("grado") ?? undefined,
    proceso: busqueda.get("proceso") ?? undefined,
  });
  if (!resultado.ok) {
    return new NextResponse("No pudimos preparar el archivo. Intenta de nuevo.", { status: 500 });
  }

  const { error } = await supabase.rpc("admin_registrar_exportacion", {
    p_lista: lista,
    p_formato: formato,
    p_filas: resultado.tabla.filas.length,
    p_filtros: resultado.filtros,
  });
  if (error) {
    registrar("error", { evento: "exportar_registro_fallo", codigo: error.code, mensaje: error.message });
    return new NextResponse("No pudimos registrar la descarga, así que no se generó el archivo. Intenta de nuevo.", { status: 503 });
  }

  const hoy = hoyBogota();
  const archivo = nombreArchivo(lista as ListaExportar, resultado.detalle, hoy, formato);
  const cuerpo =
    formato === "csv"
      ? tablaACsv(resultado.tabla)
      : tablaAXlsx(resultado.tabla, {
          titulo: TITULO_LISTA[lista as ListaExportar],
          lineas: lineasEncabezado(formatearFechaLarga(hoy), nombre ?? null, resultado.tabla.filas.length, resultado.filtros),
        });
  return new NextResponse(typeof cuerpo === "string" ? cuerpo : new Uint8Array(cuerpo), {
    headers: {
      "Content-Type":
        formato === "csv" ? "text/csv; charset=utf-8" : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${archivo}"`,
      "Cache-Control": "no-store, private",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
