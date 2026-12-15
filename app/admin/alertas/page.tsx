import type { Metadata } from "next";
import Link from "next/link";
import { AdminShell } from "@/components/admin/AdminShell";
import { FilaAlerta } from "@/components/admin/FilaAlerta";
import { FilaRecuperacion } from "@/components/admin/FilaRecuperacion";
import { FilaAlertaAutomatica } from "@/components/admin/FilaAlertaAutomatica";
import { listarAlertasAutomaticas } from "@/lib/admin/alertasAutomaticas";
import { TITULO_ALERTA_AUTOMATICA } from "@/lib/alertasAutomaticasTipos";
import { exigirAdmin } from "@/lib/admin/servidor";
import { listarAlertas, type EstadoAlerta } from "@/lib/admin/alertas";
import { listarRecuperaciones } from "@/lib/admin/recuperaciones";

export const metadata: Metadata = { title: "Alertas · Admin · Green Alliance" };

/**
 * Bandeja de alertas (pieza 3m): retiro anticipado, renovación y cambio de cuenta bancaria, recuperación de
 * acceso y, en «Pendientes», las alertas automáticas (20261212000000).
 */
export default async function AlertasPage({ searchParams }: { searchParams: Promise<{ estado?: string }> }) {
  const { supabase, nombre, userId } = await exigirAdmin();
  const { estado: crudo } = await searchParams;
  const estado: EstadoAlerta = crudo === "atendida" ? "atendida" : "pendiente";
  const [{ filas, error }, recuperaciones, automaticas] = await Promise.all([
    listarAlertas(supabase, estado),
    listarRecuperaciones(supabase, userId, estado === "pendiente" ? "pendiente" : "resueltas"),
    estado === "pendiente" ? listarAlertasAutomaticas(supabase) : Promise.resolve({ grupos: [], total: 0, error: false }),
  ]);
  const totalVisibles = filas.length + recuperaciones.filas.length + automaticas.total;

  return (
    <AdminShell nombre={nombre} seccion="alertas">
      <h1 className="m-0 font-display text-30 font-semibold tracking-titular lg:text-34">Alertas</h1>
      <nav aria-label="Filtrar por estado" className="flex gap-2">
        {(["pendiente", "atendida"] as const).map((e) => (
          <Link
            key={e}
            href={`/admin/alertas?estado=${e}`}
            aria-current={estado === e ? "page" : undefined}
            className={
              "flex h-11 items-center rounded-full px-4 text-14 font-semibold no-underline " +
              (estado === e
                ? "bg-admin-rojo-fondo text-admin-rojo-2"
                : "text-admin-texto-3 shadow-[inset_0_0_0_1px_var(--ga-admin-borde)]")
            }
          >
            {e === "pendiente"
              ? `Pendientes${estado === e ? ` · ${totalVisibles}` : ""}`
              : "Atendidas"}
          </Link>
        ))}
      </nav>
      {recuperaciones.error ? (
        <p className="m-0 rounded-12 bg-admin-superficie p-4 text-15 text-admin-rojo-2">
          No pudimos cargar las solicitudes de recuperación de acceso.
        </p>
      ) : recuperaciones.filas.length > 0 ? (
        <section aria-labelledby="recuperacion-titulo" className="flex max-w-[820px] flex-col gap-2.5">
          <h2
            id="recuperacion-titulo"
            className="m-0 text-12 font-semibold text-admin-texto-3"
          >
            Recuperación de acceso
          </h2>
          <div className="overflow-hidden rounded-20 bg-admin-superficie">
            {recuperaciones.filas.map((r) => (
              <FilaRecuperacion key={r.id} fila={r} />
            ))}
          </div>
        </section>
      ) : null}
      {error ? (
        <p className="m-0 rounded-12 bg-admin-superficie p-4 text-15 text-admin-rojo-2">
          No pudimos cargar las alertas. Intenta de nuevo.
        </p>
      ) : totalVisibles === 0 ? (
        <p className="m-0 rounded-12 bg-admin-superficie p-4 text-15 text-admin-texto-3">
          No hay alertas {estado === "pendiente" ? "pendientes" : "atendidas"}.
        </p>
      ) : filas.length === 0 ? null : (
        <section aria-labelledby="pedidos-titulo" className="flex max-w-[820px] flex-col gap-2.5">
          <h2 id="pedidos-titulo" className="m-0 text-12 font-semibold text-admin-texto-3">
            Avisos de los asociados
          </h2>
          <div className="overflow-hidden rounded-20 bg-admin-superficie">
            {filas.map((a) => (
              <FilaAlerta key={a.id} alerta={a} />
            ))}
          </div>
        </section>
      )}
      {automaticas.error ? (
        <p className="m-0 rounded-12 bg-admin-superficie p-4 text-15 text-admin-rojo-2">
          No pudimos cargar las alertas automáticas. Intenta de nuevo.
        </p>
      ) : null}
      {automaticas.grupos.map((g) => (
        <section key={g.tipo} aria-labelledby={`auto-${g.tipo}`} className="flex max-w-[820px] flex-col gap-2.5">
          <h2 id={`auto-${g.tipo}`} className="m-0 text-12 font-semibold text-admin-texto-3">
            {TITULO_ALERTA_AUTOMATICA[g.tipo]} · {g.filas.length}
          </h2>
          <div className="overflow-hidden rounded-20 bg-admin-superficie">
            {g.filas.map((f) => (
              <FilaAlertaAutomatica key={f.clave} fila={f} />
            ))}
          </div>
        </section>
      ))}
    </AdminShell>
  );
}
