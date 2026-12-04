import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminShell } from "@/components/admin/AdminShell";
import { IconoVolver } from "@/components/ui/Iconos";
import { cargarClientesDeAsesor } from "@/lib/admin/clientesAsesor";
import { exigirAdmin } from "@/lib/admin/servidor";
import { textoResumenClientes } from "@/lib/clientesAsesorPdf";

export const metadata: Metadata = { title: "Clientes del asesor · Admin · Green Alliance" };

/**
 * Clientes de un asesor (pedido de Sebas, 1-dic-2026): los asociados que trae
 * o tiene asignados y sus afiliaciones en trámite, con el botón para descargar
 * el PDF. Solo admin (exigirAdmin en el servidor; el PDF vuelve a validarlo).
 */
export default async function ClientesAsesorPage({ params }: { params: Promise<{ id: string }> }) {
  const { supabase, nombre } = await exigirAdmin();
  const { id } = await params;
  const { datos, error } = await cargarClientesDeAsesor(supabase, id);
  if (!datos && !error) notFound();

  return (
    <AdminShell nombre={nombre} seccion="asesores">
      <div className="flex items-center gap-3">
        <Link
          href="/admin/asesores"
          aria-label="Volver a la lista de asesores"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-admin-superficie"
        >
          <IconoVolver tamano={20} grosor={1.8} />
        </Link>
        <h1 className="m-0 font-display text-24 font-semibold tracking-titular lg:text-34">
          {datos ? `Clientes de ${datos.asesor.nombre}` : "Clientes del asesor"}
        </h1>
      </div>

      {error || !datos ? (
        <p className="m-0 rounded-12 bg-admin-superficie p-4 text-15 text-admin-rojo-2">
          No pudimos cargar los clientes. Intenta de nuevo.
        </p>
      ) : (
        <>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="m-0 text-15 text-admin-texto-2">{textoResumenClientes(datos.asociados, datos.enTramite)}</p>
            <a
              href={`/admin/asesores/${datos.asesor.id}/pdf`}
              download
              className="inline-flex h-11.5 items-center justify-center self-start rounded-full bg-admin-verde px-5 text-14 font-semibold text-admin-fondo no-underline transition-opacity hover:opacity-90"
            >
              Descargar PDF
            </a>
          </div>

          {datos.clientes.length === 0 ? (
            <p className="m-0 rounded-12 bg-admin-superficie p-4 text-15 text-admin-texto-3">Este asesor todavía no tiene clientes.</p>
          ) : (
            <section className="overflow-hidden rounded-20 bg-admin-superficie">
              {datos.clientes.map((c, i) => (
                <Link
                  key={`${c.tipo}-${c.id}`}
                  href={c.tipo === "asociado" ? `/admin/asociados/${c.id}` : `/admin/afiliaciones/${c.id}`}
                  style={{ animationDelay: `${Math.min(i, 20) * 30}ms` }}
                  className="flex flex-col gap-2 border-b border-admin-borde-sutil px-4.5 py-3.5 no-underline transition-colors duration-250 last:border-0 hover:bg-admin-superficie-2 motion-safe:animate-ga-fila-entra sm:flex-row sm:items-center sm:justify-between"
                >
                  <span className="flex flex-col gap-0.5">
                    <span className="text-15 font-semibold text-white">{c.nombre}</span>
                    <span className="text-13 text-admin-texto-3">
                      C.C. {c.cedula} · {c.grado ?? "Sin grado"} · {c.institucion ?? "—"}
                      {c.celular ? ` · ${c.celular}` : ""}
                    </span>
                  </span>
                  <span className="flex flex-wrap items-center gap-2">
                    <span
                      className={
                        "inline-flex rounded-full px-2.5 py-1 text-13 font-semibold " +
                        (c.tipo === "afiliacion"
                          ? "bg-admin-ambar-fondo text-admin-ambar"
                          : c.estado === "Inactivo"
                            ? "bg-admin-rojo-fondo text-admin-rojo-2"
                            : "bg-admin-verde-fondo text-admin-verde")
                      }
                    >
                      {c.estado}
                    </span>
                    {c.ultimoCredito ? (
                      <span className="inline-flex rounded-full bg-white/[.08] px-2.5 py-1 text-13 font-semibold text-admin-texto-2">
                        Crédito: {c.ultimoCredito}
                      </span>
                    ) : null}
                  </span>
                </Link>
              ))}
            </section>
          )}
        </>
      )}
    </AdminShell>
  );
}
