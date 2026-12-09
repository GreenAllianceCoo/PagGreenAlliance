import type { Metadata } from "next";
import Link from "next/link";
import { AdminShell } from "@/components/admin/AdminShell";
import { BotonesExportar } from "@/components/admin/BotonesExportar";
import { exigirAdminOSecretario } from "@/lib/admin/servidor";
import { filtrarAsociados, listarAsociadosConProceso } from "@/lib/admin/asociados";
import { enmascararCedula } from "@/lib/mascara";
import { ESTADOS_PROCESO } from "@/lib/procesoEjecutivo";

export const metadata: Metadata = { title: "Asociados · Admin · Green Alliance" };

/** Lista de asociados con el estado de su proceso ejecutivo (pieza 3m). La ven admin y secretario. */
export default async function AsociadosPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { supabase, nombre, rol } = await exigirAdminOSecretario();
  const { q = "" } = await searchParams;
  const { filas, error } = await listarAsociadosConProceso(supabase);
  const visibles = filtrarAsociados(filas, q);

  return (
    <AdminShell nombre={nombre} seccion="asociados" rol={rol}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="m-0 font-display text-30 font-semibold tracking-titular lg:text-34">Asociados</h1>
        {rol === "admin" ? <BotonesExportar lista="asociados" filtros={{ q: q.trim() || undefined }} /> : null}
      </div>
      <form role="search" className="flex">
        <label htmlFor="buscar-asociado" className="sr-only">
          Buscar por nombre, cédula o asesor
        </label>
        <input
          id="buscar-asociado"
          name="q"
          type="search"
          defaultValue={q}
          placeholder="Buscar por nombre, cédula o asesor"
          className="h-11.5 w-full rounded-full bg-admin-superficie px-4.5 text-16 text-admin-texto shadow-[inset_0_0_0_1px_var(--ga-admin-borde)] outline-none placeholder:text-admin-texto-3 focus-visible:shadow-[inset_0_0_0_1.5px_var(--ga-admin-verde)] lg:w-80"
        />
      </form>
      {error ? (
        <p className="m-0 rounded-12 bg-admin-superficie p-4 text-15 text-admin-rojo-2">
          No pudimos cargar los asociados. Intenta de nuevo.
        </p>
      ) : visibles.length === 0 ? (
        <p className="m-0 rounded-12 bg-admin-superficie p-4 text-15 text-admin-texto-3">No hay asociados para mostrar.</p>
      ) : (
        <section className="overflow-hidden rounded-20 bg-admin-superficie">
          {visibles.map((f, i) => {
            const paso = f.estadoProceso ? ESTADOS_PROCESO.indexOf(f.estadoProceso) + 1 : null;
            const tono =
              f.estadoProceso === "operando"
                ? "bg-admin-ambar-fondo text-admin-ambar"
                : f.estadoProceso === "terminado"
                  ? "bg-admin-verde-fondo text-admin-verde"
                  : "bg-white/[.08] text-admin-texto-2";
            return (
              <Link
                key={f.id}
                href={`/admin/asociados/${f.id}`}
                style={{ animationDelay: `${i * 40}ms` }}
                className="flex flex-col gap-2 border-b border-admin-borde-sutil px-4.5 py-3.5 no-underline transition-colors duration-250 last:border-0 hover:bg-admin-superficie-2 motion-safe:animate-ga-fila-entra sm:flex-row sm:items-center sm:justify-between"
              >
                <span className="flex flex-col gap-0.5">
                  <span className="text-15 font-semibold text-white">{f.nombre}</span>
                  <span className="text-13 text-admin-texto-3">
                    {enmascararCedula(f.cedula)} · {f.grado ?? "Sin grado"}
                  </span>
                  <span className="text-13 text-admin-texto-2">
                    Asesor: {f.asesorNombre ?? <span className="text-admin-texto-3">Sin asesor</span>}
                  </span>
                </span>
                <span className="flex flex-wrap items-center gap-2">
                  {/* §12.6 (pieza 3q): chip «Inactivo» para los dados de baja. */}
                  {f.activo ? null : (
                    <span className="inline-flex rounded-full bg-admin-rojo-fondo px-2.5 py-1 text-13 font-semibold text-admin-rojo-2">
                      Inactivo
                    </span>
                  )}
                  <span className={"inline-flex self-start rounded-full px-2.5 py-1 text-13 font-semibold " + tono}>
                    {f.estadoProcesoTexto}
                    {paso ? ` (${paso}/8)` : ""}
                  </span>
                </span>
              </Link>
            );
          })}
        </section>
      )}
    </AdminShell>
  );
}
