import type { Metadata } from "next";
import { AdminShell } from "@/components/admin/AdminShell";
import { ResumenAdmin } from "@/components/admin/ResumenAdmin";
import { contarAlertasPendientes } from "@/lib/admin/alertas";
import { cargarMetricasAdmin } from "@/lib/admin/metricas";
import { cargarResumenPagos } from "@/lib/admin/pagosResumen";
import { cargarTendencias, cargarTendenciasSemanas, MESES_CARGADOS } from "@/lib/admin/tendencias";
import { exigirAdminOSecretario } from "@/lib/admin/servidor";

export const metadata: Metadata = { title: "Resumen · Admin · Green Alliance" };

/** Dashboard «Resumen de clientes» (pieza 3r, actividad 4.7). Lo ven admin y secretario. */
export default async function AdminPage() {
  const { supabase, nombre, rol } = await exigirAdminOSecretario();
  const [metricas, tendencias, semanas, alertasPendientes, pagos] = await Promise.all([
    cargarMetricasAdmin(supabase),
    // 24 meses: el tablero compara con el mismo mes del año pasado.
    cargarTendencias(supabase, MESES_CARGADOS),
    // Vista de 3 meses por semanas (si falta la migración llega null y sigue por mes).
    cargarTendenciasSemanas(supabase),
    // El secretario no tiene «Alertas»: no se consulta.
    rol === "admin" ? contarAlertasPendientes(supabase) : Promise.resolve(0),
    // «Pagos del mes» (D6): solo admin, como /admin/pagos.
    rol === "admin" ? cargarResumenPagos(supabase) : Promise.resolve(null),
  ]);
  return (
    <AdminShell nombre={nombre} seccion="resumen" rol={rol}>
      <ResumenAdmin metricas={metricas} tendencias={tendencias} semanas={semanas} pagos={pagos} alertasPendientes={alertasPendientes} soloLectura={rol === "secretario"} />
    </AdminShell>
  );
}
