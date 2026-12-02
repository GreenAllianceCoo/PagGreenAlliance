import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminShell } from "@/components/admin/AdminShell";
import { PanelAfiliacionDetalle } from "@/components/admin/PanelAfiliacionDetalle";
import { IconoVolver } from "@/components/ui/Iconos";
import { exigirAdminOSecretario } from "@/lib/admin/servidor";
import { urlsFirmadasAfiliacion } from "@/lib/admin/fotos";
import { FILTRO_ATIENDEN, nombreGradoEmbebido, textoCuentaNomina } from "@/lib/admin/afiliacion";
import { cargarCatalogoGrados } from "@/lib/grados";
import { enmascararCedula } from "@/lib/mascara";
import { esEstadoAfiliacionValido, listarSolicitudesAfiliacion } from "../_datos";

export const metadata: Metadata = { title: "Solicitud de afiliación · Admin · Green Alliance" };

/** Detalle de una solicitud de afiliación: lista de hermanas + ficha con las 3 fotos (pieza 3e). */
export default async function DetalleAfiliacionPage({ params }: { params: Promise<{ id: string }> }) {
  const { supabase, userId: userIdAdmin, nombre: nombreAdmin, rol } = await exigirAdminOSecretario();
  const { id } = await params;

  const { data: solicitud } = await supabase
    .from("solicitudes_afiliacion")
    .select(
      "id, nombre, nombres, apellidos, cedula, grado, grados(nombre), institucion, celular, nequi, email, correo_institucional, nomina_entidad, nomina_tipo, nomina_numero, mensaje, asesor_id, referido_por, codigo_referido, estado, foto_cedula_frente, foto_cedula_reverso, foto_selfie, created_at",
    )
    .eq("id", id)
    .single();

  if (!solicitud) notFound();

  const estadoValido = esEstadoAfiliacionValido(solicitud.estado) ? solicitud.estado : "pendiente";

  const [{ data: asesor }, { data: referente }, fotos, { filas: hermanas }] = await Promise.all([
    solicitud.asesor_id
      ? supabase.from("perfiles").select("nombre_completo").eq("id", solicitud.asesor_id).single()
      : Promise.resolve({ data: null }),
    solicitud.referido_por
      ? supabase.from("perfiles").select("nombre_completo").eq("id", solicitud.referido_por).maybeSingle()
      : Promise.resolve({ data: null }),
    urlsFirmadasAfiliacion(solicitud),
    listarSolicitudesAfiliacion(supabase, estadoValido),
  ]);

  // «Asignar asesor» (P-96): solo se cargan estos datos —y solo entonces se
  // le pasan a la UI— cuando la afiliación está aprobada Y el perfil del
  // asociado todavía no tiene asesor; en cualquier otro caso no hace falta
  // (ni el botón debe aparecer, ni vale la pena gastar la consulta).
  let perfilAsociado: { id: string; asesorNombre: string | null } | null = null;
  let asesores: { id: string; nombre: string }[] = [];
  if (solicitud.estado === "aprobada") {
    const { data: perfil } = await supabase
      .from("perfiles")
      .select("id, asesor_id")
      .eq("cedula", solicitud.cedula)
      .maybeSingle();

    if (perfil?.asesor_id) {
      // Ya tiene asesor: el bloque se muestra de solo lectura («Asesor asignado: …»).
      const { data: suAsesor } = await supabase
        .from("perfiles")
        .select("nombre_completo")
        .eq("id", perfil.asesor_id)
        .maybeSingle();
      perfilAsociado = { id: perfil.id, asesorNombre: suAsesor?.nombre_completo ?? "Asesor asignado" };
    } else if (perfil) {
      perfilAsociado = { id: perfil.id, asesorNombre: null };
      const { data: listaAsesores } = await supabase
        .from("perfiles")
        .select("id, nombre_completo")
        // Asesores y admins que atienden asociados (spec-requerimientos-ricardo §2.9).
        .or(FILTRO_ATIENDEN)
        .eq("activo", true)
        .order("nombre_completo");
      // RS-17: el admin en sesión no aparece en el selector.
      asesores = (listaAsesores ?? []).filter((a) => a.id !== userIdAdmin).map((a) => ({ id: a.id, nombre: a.nombre_completo }));
    }
  }

  // «Editar datos de la solicitud» (pedido de Ricardo, 23-oct): solo admin y antes de aprobar.
  const editable = rol === "admin" && (solicitud.estado === "pendiente" || solicitud.estado === "contactado");
  const edicion = editable
    ? {
        grados: await cargarCatalogoGrados(),
        datos: {
          id: solicitud.id,
          nombres: solicitud.nombres ?? "",
          apellidos: solicitud.apellidos ?? "",
          cedula: solicitud.cedula,
          institucion: solicitud.institucion,
          grado: solicitud.grado,
          celular: solicitud.celular,
          nequi: solicitud.nequi,
          email: solicitud.email,
          correoInstitucional: solicitud.correo_institucional,
          nominaEntidad: solicitud.nomina_entidad,
          nominaTipo: solicitud.nomina_tipo,
          nominaNumero: solicitud.nomina_numero,
        },
      }
    : null;

  return (
    <AdminShell nombre={nombreAdmin} rol={rol} seccion="afiliaciones">
      <div className="flex items-center gap-3">
        <Link
          href="/admin/afiliaciones"
          aria-label="Volver a la lista de afiliaciones"
          className="flex h-10 w-10 items-center justify-center rounded-full bg-admin-superficie lg:hidden"
        >
          <IconoVolver tamano={20} grosor={1.8} />
        </Link>
        <h1 className="m-0 font-display font-semibold tracking-titular">
          <span className="text-20 lg:hidden">Solicitud de afiliación</span>
          <span className="hidden text-30 lg:inline lg:text-34">Afiliaciones</span>
        </h1>
      </div>

      <PanelAfiliacionDetalle
        solicitud={{
          id: solicitud.id,
          nombre: solicitud.nombre,
          cedula: solicitud.cedula,
          grado: solicitud.grado,
          institucion: solicitud.institucion,
          celular: solicitud.celular,
          nequi: solicitud.nequi,
          email: solicitud.email,
          mensaje: solicitud.mensaje,
          asesorNombre: asesor?.nombre_completo ?? null,
          estado: solicitud.estado,
          created_at: solicitud.created_at,
          gradoNombre: nombreGradoEmbebido(solicitud.grados),
          correoInstitucional: solicitud.correo_institucional,
          cuentaNomina: textoCuentaNomina(solicitud.nomina_entidad, solicitud.nomina_tipo, solicitud.nomina_numero),
        }}
        fotos={fotos}
        // La cédula de las «hermanas» sale ya enmascarada del servidor: solo la de la ficha abierta viaja completa.
        hermanas={hermanas.map((h) => ({ ...h, cedula: enmascararCedula(h.cedula) }))}
        perfilAsociado={perfilAsociado}
        asesores={asesores}
        edicion={edicion}
        referido={{
          codigo: solicitud.codigo_referido ?? null,
          nombreReferente: referente?.nombre_completo ?? null,
          // Mismo criterio que «Editar datos»: solo admin y antes de aprobar o rechazar.
          editable,
        }}
      />
    </AdminShell>
  );
}
