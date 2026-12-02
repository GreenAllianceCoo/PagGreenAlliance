import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminShell } from "@/components/admin/AdminShell";
import { cx } from "@/components/ui/cx";
import { cargarReferidosDe, nombreEstadoReferido } from "@/lib/admin/referidos";
import { exigirAdmin } from "@/lib/admin/servidor";
import { formatearFecha } from "@/lib/cuenta";

export const metadata: Metadata = { title: "Referidos de un afiliado · Admin · Green Alliance" };

/** Las personas que refirió un afiliado, para revisar que sean válidas antes de pagar el bono. */
export default async function ReferidosDePage({ params }: { params: Promise<{ id: string }> }) {
  const { supabase, nombre } = await exigirAdmin();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const [{ data: referente }, personas] = await Promise.all([
    supabase.from("perfiles").select("nombre_completo, cedula").eq("id", id).maybeSingle(),
    cargarReferidosDe(supabase, id),
  ]);
  if (!referente) notFound();

  return (
    <AdminShell nombre={nombre} seccion="referidos">
      <Link href="/admin/referidos" className="text-14 font-semibold text-admin-verde-2 no-underline hover:underline">
        ← Volver a referidos
      </Link>
      <h1 className="m-0 font-display text-26 font-semibold tracking-titular lg:text-30">
        Referidos de {referente.nombre_completo}
      </h1>
      <p className="m-0 text-14 text-admin-texto-3">C.C. {referente.cedula}</p>
      {personas === null ? (
        <p role="alert" className="m-0 rounded-12 bg-admin-superficie p-4 text-15 text-admin-rojo-2">
          No pudimos cargar la lista. Intenta de nuevo.
        </p>
      ) : personas.length === 0 ? (
        <p className="m-0 rounded-20 bg-admin-superficie p-5.5 text-14 text-admin-texto-3">Sin referidos.</p>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
          {personas.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 rounded-16 bg-admin-superficie px-4 py-3.5">
              <div className="flex min-w-0 flex-col gap-0.5">
                <Link
                  href={p.tipo === "asociado" ? `/admin/asociados/${p.id}` : `/admin/afiliaciones/${p.id}`}
                  className="text-15 font-semibold text-admin-texto no-underline hover:underline"
                >
                  {p.nombre}
                </Link>
                <span className="text-13 text-admin-texto-3">
                  C.C. {p.cedula} · {nombreEstadoReferido(p.estado)}
                  {p.tipo === "asociado" && !p.activo ? " · inactivo" : ""} · desde {formatearFecha(p.fecha)}
                </span>
              </div>
              <span
                className={cx(
                  "rounded-full px-3 py-1 text-13 font-semibold",
                  p.valido ? "bg-admin-verde-fondo text-admin-verde" : "text-admin-texto-3 shadow-[inset_0_0_0_1px_var(--ga-admin-borde)]",
                )}
              >
                {p.valido ? "Cuenta para el bono" : "Todavía no cuenta"}
              </span>
            </li>
          ))}
        </ul>
      )}
    </AdminShell>
  );
}
