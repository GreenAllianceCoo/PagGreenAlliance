import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { ResumenAdmin } from "@/components/admin/ResumenAdmin";
import { EsqueletoVisitas, VisitasSitioServidor } from "@/components/admin/VisitasSitioServidor";
import { contarAlertasPendientes } from "@/lib/admin/alertas";
import { cargarMetricasAdmin } from "@/lib/admin/metricas";
import { cargarResumenPagos } from "@/lib/admin/pagosResumen";
import { cargarEmbudo, cargarMetas, cargarRanking } from "@/lib/admin/tableroExtra";
import { cargarTendencias, cargarTendenciasSemanas, MESES_CARGADOS } from "@/lib/admin/tendencias";
import { exigirAdminOSecretario } from "@/lib/admin/servidor";

export const metadata: Metadata = { title: "Resumen · Admin · Green Alliance" };

/** Dashboard «Resumen de clientes» (pieza 3r, actividad 4.7). Lo ven admin y secretario. */
export default async function AdminPage() {
  const { supabase, nombre, rol } = await exigirAdminOSecretario();
  const [metricas, tendencias, semanas, alertasPendientes, pagos, embudo, metas, ranking] = await Promise.all([
    cargarMetricasAdmin(supabase),
    // 24 meses: el tablero compara con el mismo mes del año pasado.
    cargarTendencias(supabase, MESES_CARGADOS),
    // Vista de 3 meses por semanas (si falta la migración llega null y sigue por mes).
    cargarTendenciasSemanas(supabase),
    // El secretario no tiene «Alertas»: no se consulta.
    rol === "admin" ? contarAlertasPendientes(supabase) : Promise.resolve(0),
    // «Pagos del mes» (D6): solo admin, como /admin/pagos.
    rol === "admin" ? cargarResumenPagos(supabase) : Promise.resolve(null),
    // D7, D9 y D10 (migración 20261211400000; sin ella llegan null y no se muestran).
    cargarEmbudo(supabase),
    cargarMetas(supabase),
    cargarRanking(supabase),
  ]);
  return (
    <AdminShell nombre={nombre} seccion="resumen" rol={rol}>
      <ResumenAdmin metricas={metricas} tendencias={tendencias} semanas={semanas} pagos={pagos} embudo={embudo} metas={metas} ranking={ranking} alertasPendientes={alertasPendientes}
        soloLectura={rol === "secretario"}
        visitas={
          // Visitas a la página (Vercel Web Analytics). Llega aparte: no frena el resto del Resumen.
          <Suspense fallback={<EsqueletoVisitas />}>
            <VisitasSitioServidor mostrarAyuda={rol === "admin"} />
          </Suspense>
        }
      />
    </AdminShell>
  );
}
