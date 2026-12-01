import { cargarClientesDeAsesor } from "@/lib/admin/clientesAsesor";
import { generarListadoClientesPdf, nombreArchivoListado, textoResumenClientes } from "@/lib/clientesAsesorPdf";
import { formatearFechaLarga, hoyBogota } from "@/lib/fechas";
import { registrar } from "@/lib/servidor/registro";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const CABECERAS = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };

/**
 * PDF con los datos principales de los clientes de un asesor, para el ADMIN
 * (pedido de Sebas, 1-dic-2026). Se valida aquí, con la sesión real, que quien
 * lo pide es un admin activo (el secretario no); las consultas pasan por RLS
 * con esa sesión. El asesor descarga el suyo en /asesor/clientes/pdf.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return new Response("No autorizado", { status: 401, headers: CABECERAS });

  const { data: perfil } = await supabase.from("perfiles").select("rol, activo").eq("id", user.id).maybeSingle();
  if (perfil?.rol !== "admin" || perfil.activo === false) {
    return new Response("No autorizado", { status: 403, headers: CABECERAS });
  }

  const { id } = await params;
  const { datos, error } = await cargarClientesDeAsesor(supabase, id);
  if (error) return new Response("No se pudo generar el PDF", { status: 500, headers: CABECERAS });
  if (!datos) return new Response("No encontrado", { status: 404, headers: CABECERAS });

  try {
    const bytes = await generarListadoClientesPdf({
      asesorNombre: datos.asesor.nombre,
      fechaTexto: formatearFechaLarga(hoyBogota()),
      resumen: textoResumenClientes(datos.asociados, datos.enTramite),
      columnas: [
        { titulo: "#", peso: 0.35 },
        { titulo: "Nombre", peso: 2.6 },
        { titulo: "Cédula", peso: 1.1 },
        { titulo: "Grado", peso: 0.7 },
        { titulo: "Institución", peso: 1.1 },
        { titulo: "Celular", peso: 1 },
        { titulo: "Estado", peso: 1.5 },
        { titulo: "Último crédito", peso: 1.1 },
      ],
      filas: datos.clientes.map((c, i) => [
        String(i + 1),
        c.nombre,
        c.cedula,
        c.grado ?? "-",
        c.institucion ?? "-",
        c.celular ?? "-",
        c.estado,
        c.ultimoCredito ?? "-",
      ]),
    });
    registrar("info", { evento: "admin_pdf_clientes_asesor", asesorId: datos.asesor.id, filas: datos.clientes.length });
    return new Response(Buffer.from(bytes), {
      status: 200,
      headers: {
        ...CABECERAS,
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${nombreArchivoListado(datos.asesor.nombre)}"`,
      },
    });
  } catch (e) {
    registrar("error", { evento: "admin_pdf_clientes_asesor_fallo", mensaje: e instanceof Error ? e.message : "desconocido" });
    return new Response("No se pudo generar el PDF", { status: 500, headers: CABECERAS });
  }
}
