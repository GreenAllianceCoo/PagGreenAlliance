import type { Metadata } from "next";
import Link from "next/link";
import { AdminShell } from "@/components/admin/AdminShell";
import { BotonesExportar } from "@/components/admin/BotonesExportar";
import { AccionesBono, ConfiguracionReferidos } from "@/components/admin/PanelReferidos";
import { TarjetaKpi } from "@/components/admin/TarjetaKpi";
import { cx } from "@/components/ui/cx";
import { cargarPanelReferidos, NOMBRE_ESTADO_BONO, type EstadoBono } from "@/lib/admin/referidos";
import { exigirAdmin } from "@/lib/admin/servidor";
import { formatearFecha } from "@/lib/cuenta";
import { formatearPesos } from "@/lib/referidos/codigo";

export const metadata: Metadata = { title: "Referidos · Admin · Green Alliance" };

const TONO_BONO: Record<EstadoBono, string> = {
  por_revisar: "bg-admin-ambar-fondo text-admin-ambar",
  verificado: "bg-admin-azul-fondo text-admin-azul",
  pagado: "bg-admin-verde-fondo text-admin-verde",
  anulado: "bg-admin-rojo-fondo text-admin-rojo-2",
};

/**
 * Solo admin (pedido de Sebas, 2026-12-02): programa de códigos de referido.
 * Configuración, avance de cada afiliado que ha referido a alguien y bonos
 * por revisar, verificar (forma de pago acordada) y pagar.
 */
export default async function ReferidosPage() {
  const { supabase, nombre } = await exigirAdmin();
  const { config, filas, error } = await cargarPanelReferidos(supabase);
  const porRevisar = filas.filter((f) => f.bonoEstado === "por_revisar").length;
  const verificados = filas.filter((f) => f.bonoEstado === "verificado").length;
  const pagados = filas.filter((f) => f.bonoEstado === "pagado");

  return (
    <AdminShell nombre={nombre} seccion="referidos" contadorSeccionActual={porRevisar || undefined}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="m-0 font-display text-30 font-semibold tracking-titular lg:text-34">Referidos</h1>
        {!error && config ? <BotonesExportar lista="referidos" /> : null}
      </div>
      {error || !config ? (
        <p role="alert" className="m-0 max-w-[640px] rounded-12 bg-admin-superficie p-4 text-15 text-admin-rojo-2">
          No pudimos cargar los referidos. Si es la primera vez, falta aplicar la migración 20261202000000 en la base.
        </p>
      ) : (
        <div className="flex flex-col gap-5">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <TarjetaKpi etiqueta="Afiliados que han referido" valor={filas.length} />
            <TarjetaKpi etiqueta="Bonos por revisar" valor={porRevisar} tono="ambar" />
            <TarjetaKpi etiqueta="Verificados sin pagar" valor={verificados} tono="azul" />
            <TarjetaKpi
              etiqueta="Bonos pagados"
              valor={pagados.length}
              tono="verde"
              nota={formatearPesos(pagados.reduce((t, f) => t + (f.bonoMonto ?? 0), 0))}
            />
          </div>

          <div className="max-w-[640px]">
            <ConfiguracionReferidos config={config} />
          </div>

          <section aria-labelledby="ref-lista-titulo" className="flex flex-col gap-3">
            <h2 id="ref-lista-titulo" className="m-0 text-18 font-semibold">
              Afiliados con referidos
            </h2>
            {filas.length === 0 ? (
              <p className="m-0 rounded-20 bg-admin-superficie p-5.5 text-14 text-admin-texto-3">
                Todavía nadie se ha registrado con un código de referido.
              </p>
            ) : (
              <ul className="m-0 flex list-none flex-col gap-3 p-0">
                {filas.map((f) => (
                  <li key={f.asociadoId} className="flex flex-col gap-3 rounded-20 bg-admin-superficie p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex min-w-0 flex-col gap-0.5">
                        <Link
                          href={`/admin/referidos/${f.asociadoId}`}
                          className="text-16 font-semibold text-admin-texto no-underline hover:underline"
                        >
                          {f.nombre}
                        </Link>
                        <span className="text-13 text-admin-texto-3">
                          C.C. {f.cedula} · Código {f.codigo ?? "sin generar"}
                          {f.personalizado ? " (personalizado)" : ""}
                        </span>
                      </div>
                      {f.bonoEstado ? (
                        <span className={cx("rounded-full px-3 py-1 text-13 font-semibold", TONO_BONO[f.bonoEstado])}>
                          Bono {NOMBRE_ESTADO_BONO[f.bonoEstado].toLowerCase()} · {formatearPesos(f.bonoMonto ?? 0)}
                        </span>
                      ) : null}
                    </div>
                    <p className="m-0 text-14 text-admin-texto-2">
                      <strong className="text-admin-texto">
                        {f.validos} de {config.meta}
                      </strong>{" "}
                      referidos válidos{f.enProceso > 0 ? ` · ${f.enProceso} en proceso` : ""}
                      {f.alcanzadoAt ? ` · meta alcanzada el ${formatearFecha(f.alcanzadoAt)}` : ""}
                      {f.pagadoAt ? ` · pagado el ${formatearFecha(f.pagadoAt)}` : ""}
                    </p>
                    {f.formaPago ? (
                      <p className="m-0 text-14 text-admin-texto-2">
                        <span className="text-admin-texto-3">Forma de pago:</span> {f.formaPago}
                      </p>
                    ) : null}
                    {f.nota ? (
                      <p className="m-0 text-14 text-admin-texto-2">
                        <span className="text-admin-texto-3">Nota:</span> {f.nota}
                      </p>
                    ) : null}
                    {f.bonoEstado ? <AccionesBono asociadoId={f.asociadoId} estadoBono={f.bonoEstado} /> : null}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </AdminShell>
  );
}
