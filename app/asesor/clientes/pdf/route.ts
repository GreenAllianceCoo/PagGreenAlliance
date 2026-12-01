import { generarListadoClientesPdf, nombreArchivoListado, textoResumenClientes } from "@/lib/clientesAsesorPdf";
import { puedeAtender } from "@/lib/asesor/puedeAtender";
import { etiquetaUltimoCredito, sanitizarFilaResumen } from "@/lib/asesor/resumen";
import { formatearFechaLarga, hoyBogota } from "@/lib/fechas";
import { registrar } from "@/lib/servidor/registro";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const CABECERAS = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };

/**
 * PDF con los datos principales de «Mis clientes» del asesor en sesión (pedido
 * de Sebas, 1-dic-2026). No recibe ids: todo sale de la sesión, y los datos
 * vienen de resumen_clientes_asesor(), que en la base se autofiltra por
 * auth.uid() y puede_atender(). Mismo nivel de privacidad que la pantalla:
 * cédula enmascarada y nunca celular, correo, Nequi ni fotos.
 */
export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return new Response("No autorizado", { status: 401, headers: CABECERAS });

  const { data: perfil } = await supabase
    .from("perfiles")
    .select("nombre_completo, rol, atiende_asociados, activo")
    .eq("id", user.id)
    .maybeSingle();
  if (!puedeAtender(perfil)) return new Response("No autorizado", { status: 403, headers: CABECERAS });

  const { data, error } = await supabase.rpc("resumen_clientes_asesor");
  if (error) {
    registrar("error", { evento: "asesor_pdf_clientes_fallo", codigo: error.code, mensaje: error.message });
    return new Response("No se pudo generar el PDF", { status: 500, headers: CABECERAS });
  }
  const filas = ((data ?? []) as Record<string, unknown>[]).map(sanitizarFilaResumen);
  const asociados = filas.filter((f) => f.origen === "asociado");
  const claves = new Set(asociados.map((f) => `${f.nombre}|${f.cedula}`));
  // Afiliaciones aún en trámite (las aprobadas ya son asociados; las rechazadas no son clientes).
  const enTramite = filas.filter(
    (f) =>
      f.origen === "solicitud_afiliacion" &&
      (f.estado_afiliacion === "pendiente" || f.estado_afiliacion === "contactado") &&
      !claves.has(`${f.nombre}|${f.cedula}`),
  );
  const ordenados = [...asociados].sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
  const nombre = (perfil?.nombre_completo as string | null) ?? "Asesor";

  try {
    const bytes = await generarListadoClientesPdf({
      asesorNombre: nombre,
      fechaTexto: formatearFechaLarga(hoyBogota()),
      resumen: textoResumenClientes(asociados.length, enTramite.length),
      columnas: [
        { titulo: "#", peso: 0.35 },
        { titulo: "Nombre", peso: 3 },
        { titulo: "Cédula", peso: 1.2 },
        { titulo: "Grado", peso: 0.8 },
        { titulo: "Estado", peso: 1.6 },
        { titulo: "Último crédito", peso: 1.2 },
      ],
      filas: [...ordenados, ...enTramite].map((f, i) => [
        String(i + 1),
        f.nombre,
        f.cedula ?? "",
        f.grado ?? "-",
        f.origen === "asociado"
          ? "Asociado"
          : f.estado_afiliacion === "contactado"
            ? "Afiliación contactada"
            : "Afiliación pendiente",
        f.origen === "asociado" ? etiquetaUltimoCredito(f) : "-",
      ]),
    });
    registrar("info", { evento: "asesor_pdf_clientes", filas: asociados.length + enTramite.length });
    return new Response(Buffer.from(bytes), {
      status: 200,
      headers: {
        ...CABECERAS,
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${nombreArchivoListado(nombre)}"`,
      },
    });
  } catch (e) {
    registrar("error", { evento: "asesor_pdf_clientes_fallo", mensaje: e instanceof Error ? e.message : "desconocido" });
    return new Response("No se pudo generar el PDF", { status: 500, headers: CABECERAS });
  }
}
