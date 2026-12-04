import type { Metadata } from "next";
import { CuentaDemo } from "@/components/asesor/CuentaDemo";
import { EncabezadoAdmin } from "@/components/admin/EncabezadoAdmin";
import { exigirAdmin } from "@/lib/admin/servidor";
import { referidosDemo, CODIGO_REFERIDO_DEMO } from "@/lib/admin/cuentaDemo";
import { cargarPaquetesDemo } from "@/lib/asesor/cargarPaquetesDemo";
import { fotoDemoDeQuienesSomos, nombreParaMostrar } from "@/lib/equipo/fotoDemo";
import { cargarCatalogoGrados } from "@/lib/grados";
import { cargarConveniosAutenticados } from "@/lib/conveniosServidor";
import { rutaAfiliacionConCodigo } from "@/lib/referidos/codigo";
import { cargarProgramaReferidos } from "@/lib/referidos/servidor";
import { urlDelSitio } from "@/lib/servidor/sitio";
import { cargarGanadorSorteo } from "@/lib/sorteo/ganador";
import { vistaSorteo } from "@/lib/sorteo/vista";

export const metadata: Metadata = {
  title: "Demostración · Panel de administración · Cooperativa Green Alliance",
};

/**
 * Cuenta de demostración para los administradores: el simulador de
 * /asesor/demo (institución, grado, tope, porcentaje y monto) dentro de la
 * misma página que ve el asociado en /cuenta (pedido de Sebas, 2026-12-04):
 * carné con el nombre y la foto de Quiénes somos del admin, sorteo y cuadro
 * de referidos de ejemplo. No guarda nada: solo LEE tablas de referencia.
 */
export default async function AdminDemoPage() {
  const { supabase, userId, nombre } = await exigirAdmin();
  const [paquetesPorGrado, catalogoGrados, convenios, programa, ganadorSorteo, { data: fotoPerfil }] =
    await Promise.all([
      cargarPaquetesDemo(supabase, "admin_demo_grados_fallo"),
      cargarCatalogoGrados(supabase),
      cargarConveniosAutenticados(supabase),
      cargarProgramaReferidos(supabase),
      cargarGanadorSorteo(supabase),
      // Foto pública de /quienes-somos (si el admin tiene una subida); si la columna no existe, null.
      supabase.from("perfiles").select("foto_publica_path").eq("id", userId).maybeSingle(),
    ]);

  const enlaceRegistro = await urlDelSitio(rutaAfiliacionConCodigo(CODIGO_REFERIDO_DEMO));

  return (
    <CuentaDemo
      nombreAsesor={nombre}
      paquetesPorGrado={paquetesPorGrado}
      catalogoGrados={catalogoGrados}
      convenios={convenios}
      encabezado={<EncabezadoAdmin nombre={nombre} seccion="demo" />}
      volver={{ href: "/admin", texto: "Volver al panel" }}
      vistaAsociado={{
        nombre: nombreParaMostrar(nombre, true),
        fotoUrl: fotoDemoDeQuienesSomos(
          nombre,
          (fotoPerfil as { foto_publica_path?: string | null } | null)?.foto_publica_path ?? null,
          undefined,
          true,
        ),
        // Sorteo simulado (no llama a la base ni a Resend; el número de prueba es 123456).
        sorteo: { ...vistaSorteo(null), demo: true, abiertoInicial: false },
        referidos: programa.activo ? referidosDemo(programa, enlaceRegistro) : null,
        ganadorSorteo,
      }}
    />
  );
}
