import type { Metadata } from "next";
import Link from "next/link";
import { AdminShell } from "@/components/admin/AdminShell";
import { BotonesExportar } from "@/components/admin/BotonesExportar";
import { BotonPagoDelMes, TarjetaPagoMes } from "@/components/admin/PagosMes";
import { filtrarAsociados } from "@/lib/admin/asociados";
import { cargarPagosDelMes } from "@/lib/admin/pagosMes";
import { exigirAdmin } from "@/lib/admin/servidor";
import { formatearPesos } from "@/lib/cuenta";
import { hoyBogota } from "@/lib/fechas";
import { enmascararCedula } from "@/lib/mascara";
import { esMesISO, mesDeFecha, mesesParaElegir, moverMes, nombreMes } from "@/lib/pagosMes";

export const metadata: Metadata = { title: "Pagos del mes · Admin · Green Alliance" };

const CLASE_FLECHA =
  "flex h-11 w-11 items-center justify-center rounded-full bg-admin-superficie text-18 font-semibold text-admin-texto no-underline shadow-[inset_0_0_0_1px_var(--ga-admin-borde)] hover:bg-white/[.06]";

/**
 * «Pagos del mes» (pedido de Sebas, 11-dic-2026): cada asociado con lo que se
 * recibió por su desprendible ese mes, los descuentos (banco y 30 % de la
 * cooperativa), lo que se le entrega y cuándo. Solo admin. Solo salen los
 * asociados con el proceso ejecutivo en «Operando» (y quien ya tenga pago ese mes).
 */
export default async function PagosPage({ searchParams }: { searchParams: Promise<{ mes?: string; q?: string }> }) {
  const { supabase, nombre } = await exigirAdmin();
  const { mes: mesParam = "", q = "" } = await searchParams;
  const hoy = hoyBogota();
  const mes = esMesISO(mesParam) ? mesParam : mesDeFecha(hoy);
  const resultado = await cargarPagosDelMes(supabase, mes);

  const filas = resultado.ok ? resultado.filas : [];
  const visiblesIds = new Set(filtrarAsociados(filas.map((f) => f.asociado), q).map((a) => a.id));
  const visibles = filas.filter((f) => visiblesIds.has(f.asociado.id));
  const pagos = filas.flatMap((f) => (f.pago ? [f.pago] : []));
  const suma = (k: "montoRecibido" | "descuentoBanco" | "descuentoCooperativa" | "valorAsociado") =>
    pagos.reduce((t, p) => t + p[k], 0);
  const enlaceMes = (m: string) => `/admin/pagos?${new URLSearchParams({ mes: m, ...(q.trim() ? { q: q.trim() } : {}) })}`;
  const meses = mesesParaElegir(hoy);

  return (
    <AdminShell nombre={nombre} seccion="pagos">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="m-0 font-display text-30 font-semibold tracking-titular lg:text-34">Pagos del mes</h1>
        {resultado.ok ? <BotonesExportar lista="pagos" filtros={{ mes, q: q.trim() || undefined }} /> : null}
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <Link href={enlaceMes(moverMes(mes, -1))} aria-label="Mes anterior" className={CLASE_FLECHA}>
          ‹
        </Link>
        <p className="m-0 min-w-[190px] text-center font-display text-20 font-semibold" data-testid="mes-pagos">
          {nombreMes(mes)}
        </p>
        <Link href={enlaceMes(moverMes(mes, 1))} aria-label="Mes siguiente" className={CLASE_FLECHA}>
          ›
        </Link>
        {mes !== mesDeFecha(hoy) ? (
          <Link href={enlaceMes(mesDeFecha(hoy))} className="ml-1 text-14 font-semibold text-admin-texto-2 underline">
            Ir al mes actual
          </Link>
        ) : null}
      </div>

      {!resultado.ok ? (
        <p role="alert" className="m-0 rounded-12 bg-admin-superficie p-4 text-15 text-admin-rojo-2">
          {resultado.sinMigracion
            ? "Falta aplicar en la base la migración 20261211000000 (pagos del mes)."
            : "No pudimos cargar los pagos. Intenta de nuevo."}
        </p>
      ) : (
        <>
          <section aria-label="Totales del mes" className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            {[
              { t: "Registrados", v: `${pagos.length} de ${filas.length}` },
              { t: "Total recibido", v: formatearPesos(suma("montoRecibido")) },
              { t: "Banco", v: formatearPesos(suma("descuentoBanco")) },
              { t: "Cooperativa", v: formatearPesos(suma("descuentoCooperativa")) },
              { t: "Para asociados", v: formatearPesos(suma("valorAsociado")), verde: true },
            ].map((k) => (
              <div key={k.t} className="flex flex-col gap-1 rounded-20 bg-admin-superficie p-4.5">
                <span className="text-12 font-semibold text-admin-texto-3">{k.t}</span>
                <span className={`font-display text-20 font-semibold tabular-nums ${k.verde ? "text-admin-verde-2" : "text-admin-texto"}`}>{k.v}</span>
              </div>
            ))}
          </section>

          <form role="search" className="flex">
            <input type="hidden" name="mes" value={mes} />
            <label htmlFor="buscar-pago" className="sr-only">
              Buscar por nombre, cédula o asesor
            </label>
            <input
              id="buscar-pago"
              name="q"
              type="search"
              defaultValue={q}
              placeholder="Buscar por nombre, cédula o asesor"
              className="h-11.5 w-full rounded-full bg-admin-superficie px-4.5 text-16 text-admin-texto shadow-[inset_0_0_0_1px_var(--ga-admin-borde)] outline-none placeholder:text-admin-texto-3 focus-visible:shadow-[inset_0_0_0_1.5px_var(--ga-admin-verde)] lg:w-80"
            />
          </form>

          {visibles.length === 0 ? (
            <p className="m-0 rounded-12 bg-admin-superficie p-4 text-15 text-admin-texto-3">
              No hay asociados con el proceso en «Operando» para mostrar.
            </p>
          ) : (
            <section className="flex flex-col rounded-20 bg-admin-superficie px-4.5">
              {visibles.map(({ asociado, pago }) => (
                <div key={asociado.id} className="flex flex-col gap-2 border-b border-admin-borde-sutil py-4 last:border-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Link href={`/admin/asociados/${asociado.id}`} className="flex flex-col gap-0.5 no-underline">
                      <span className="text-15 font-semibold text-white">{asociado.nombre}</span>
                      <span className="text-13 text-admin-texto-3">
                        {enmascararCedula(asociado.cedula)} · {asociado.grado ?? "Sin grado"}
                        {asociado.activo ? "" : " · Inactivo"}
                      </span>
                    </Link>
                    {pago ? (
                      <span className="inline-flex rounded-full bg-admin-verde-fondo px-2.5 py-1 text-13 font-semibold text-admin-verde">
                        Registrado
                      </span>
                    ) : (
                      <span className="inline-flex rounded-full bg-white/[.08] px-2.5 py-1 text-13 font-semibold text-admin-texto-2">
                        Sin registrar
                      </span>
                    )}
                  </div>
                  {pago ? (
                    <TarjetaPagoMes pago={pago} conMes={false} />
                  ) : asociado.activo && asociado.estadoProceso === "operando" ? (
                    <BotonPagoDelMes
                      asociadoId={asociado.id}
                      nombre={asociado.nombre}
                      meses={meses}
                      mesInicial={mes}
                      hoy={hoy}
                      compacto
                    />
                  ) : null}
                </div>
              ))}
            </section>
          )}
        </>
      )}
    </AdminShell>
  );
}
