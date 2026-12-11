"use client";

import Link from "next/link";
import { GraficaMeses } from "@/components/admin/GraficaMeses";
import { IconoSeccion } from "@/components/admin/IconoSeccion";
import { formatearPesos } from "@/lib/cuenta";
import { pesosCorto, mesLargo, variacion } from "@/lib/admin/tendencias";
import { promedioPorPago, type MesPagos, type ResumenPagos } from "@/lib/admin/pagosResumen";

function Cifra({ etiqueta, valor, nota, enlace }: { etiqueta: string; valor: string; nota?: React.ReactNode; enlace?: { href: string; texto: string } }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5 rounded-16 bg-admin-superficie-2 px-4 py-3.5">
      <span className="text-13 text-admin-texto-3">{etiqueta}</span>
      <span className="font-display text-26 font-semibold leading-none tracking-cifra text-admin-texto">{valor}</span>
      {nota ? <span className="text-13 text-admin-texto-3">{nota}</span> : null}
      {enlace ? (
        <Link href={enlace.href} className="self-start text-13 font-semibold text-admin-verde-2 no-underline hover:underline">
          {enlace.texto}
        </Link>
      ) : null}
    </div>
  );
}

/**
 * Mejora D6: «Pagos del mes» en el Resumen (solo admin). Lo entregado a los
 * asociados en Operando, cuántos pagos van este mes de cuántos posibles,
 * el promedio y la tendencia de 12 meses.
 */
export function PagosResumen({ resumen }: { resumen: ResumenPagos | null }) {
  if (!resumen || resumen.meses.length === 0) return null;
  const actual = resumen.meses[resumen.meses.length - 1];
  const anterior: MesPagos | null = resumen.meses.length > 1 ? resumen.meses[resumen.meses.length - 2] : null;
  const cambio = variacion(actual.entregado, anterior?.entregado);
  const promedio = promedioPorPago(actual);
  const faltan = Math.max(0, resumen.operando - resumen.conPagoMes);
  const avance = resumen.operando > 0 ? Math.min(100, (resumen.conPagoMes / resumen.operando) * 100) : 0;

  return (
    <section aria-labelledby="pagos-resumen" className="flex flex-col gap-4 rounded-20 bg-admin-superficie p-5">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div className="flex flex-col gap-1">
          <h2 id="pagos-resumen" className="m-0 flex items-center gap-2.5 font-display text-18 font-semibold">
            <IconoSeccion seccion="pagos" />
            Pagos del mes · {mesLargo(actual.mes)}
          </h2>
          <p className="m-0 text-14 text-admin-texto-3">Solo asociados con el proceso en Operando.</p>
        </div>
        <Link href="/admin/pagos" className="text-14 font-semibold text-admin-verde-2 no-underline hover:underline">
          Ir a Pagos del mes →
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Cifra
          etiqueta="Entregado a asociados"
          valor={formatearPesos(actual.entregado)}
          nota={
            cambio && anterior ? (
              <>
                <strong className={cambio.diferencia > 0 ? "text-admin-verde-2" : cambio.diferencia < 0 ? "text-admin-rojo-2" : ""}>
                  {cambio.diferencia === 0 ? "= igual" : `${cambio.diferencia > 0 ? "▲" : "▼"} ${pesosCorto(Math.abs(cambio.diferencia))}`}
                </strong>{" "}
                vs {mesLargo(anterior.mes).split(" ")[0]}
              </>
            ) : undefined
          }
        />
        <div className="flex min-w-0 flex-col gap-1.5 rounded-16 bg-admin-superficie-2 px-4 py-3.5">
          <span className="text-13 text-admin-texto-3">Pagos registrados este mes</span>
          <span className="font-display text-26 font-semibold leading-none tracking-cifra text-admin-texto">
            {resumen.conPagoMes}
            <span className="text-16 text-admin-texto-3"> de {resumen.operando}</span>
          </span>
          {/* Barra con la meta (todos los de Operando): el largo es el avance. */}
          <div
            role="img"
            aria-label={`${resumen.conPagoMes} de ${resumen.operando} asociados en Operando ya tienen pago este mes`}
            className="h-2 overflow-hidden rounded-full bg-admin-fondo"
          >
            <div className="h-2 rounded-full bg-admin-verde" style={{ width: `${avance}%` }} />
          </div>
          <span className="text-13 text-admin-texto-3">{faltan === 0 ? "Todos tienen su pago" : `Faltan ${faltan}`}</span>
        </div>
        <Cifra etiqueta="Promedio por asociado" valor={promedio == null ? "—" : formatearPesos(promedio)} nota={`${actual.pagos} ${actual.pagos === 1 ? "pago" : "pagos"} este mes`} />
        <Cifra
          etiqueta="Por entregar"
          valor={formatearPesos(resumen.porEntregar.monto)}
          nota={`${resumen.porEntregar.conteo} ${resumen.porEntregar.conteo === 1 ? "pago" : "pagos"} con entrega de hoy en adelante`}
        />
      </div>

      <GraficaMeses<MesPagos>
        id="tendencia-pagos"
        titulo={`Últimos ${resumen.meses.length} meses`}
        meses={resumen.meses}
        series={[
          { nombre: "Recibido (desprendibles)", claseColor: "bg-admin-serie-1", valor: (m) => m.recibido },
          { nombre: "Entregado a asociados", claseColor: "bg-admin-serie-2", valor: (m) => m.entregado },
        ]}
        extras={[
          { nombre: "Para la cooperativa", valor: (m) => m.cooperativa },
          { nombre: "Pagos", valor: (m) => m.pagos, formato: (n) => `${Math.round(n)}` },
        ]}
        formato={formatearPesos}
        formatoEje={pesosCorto}
        seleccionado={actual.mes}
        incrustada
      />
    </section>
  );
}
