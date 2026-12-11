import { formatearPesos } from "@/lib/cuenta";
import { diasEntre, type FechaISO } from "@/lib/fechas";
import { formatearFechaConDia, nombreMes, type PagoMesAsociado } from "@/lib/pagosMes";

/**
 * «Tu pago del mes» en /cuenta (pedido de Sebas, 11-dic-2026): lo que el
 * asociado recibe este mes y el día exacto en que le llega. Solo ve el valor
 * final (public.mis_pagos_mes()), nunca el del desprendible ni los descuentos.
 */
export function TarjetaPagoMes({ pagos, hoy }: { pagos: PagoMesAsociado[]; hoy: FechaISO }) {
  if (pagos.length === 0) return null;
  const [ultimo, ...anteriores] = pagos;
  const faltan = diasEntre(hoy, ultimo.fechaEntrega);
  const cuando =
    faltan === 0 ? "Te llega hoy," : faltan === 1 ? "Te llega mañana," : faltan > 1 ? "Te llega el" : "Fecha de entrega:";
  return (
    <section
      aria-labelledby="titulo-pago-mes"
      data-testid="tarjeta-pago-mes"
      className="flex flex-col gap-3 rounded-28 bg-ga-superficie p-5 motion-safe:animate-ga-aparecer lg:px-8 lg:py-7"
    >
      <h2 id="titulo-pago-mes" className="m-0 font-display text-18 font-semibold lg:text-22">
        Tu pago de {nombreMes(ultimo.mes).toLowerCase()}
      </h2>
      <div className="flex flex-col gap-1">
        <span className="text-14 text-ga-texto-3">Vas a recibir</span>
        <span className="font-display text-44 font-semibold leading-none tracking-cifra text-ga-verde lg:text-[56px]">
          {formatearPesos(ultimo.valorAsociado)}
        </span>
      </div>
      <p className="m-0 rounded-10 bg-ga-fondo-suave p-3 text-15 leading-150 text-ga-texto-2 lg:px-3.5">
        {cuando} <strong className="text-ga-navy">{formatearFechaConDia(ultimo.fechaEntrega)}</strong>.
      </p>
      {anteriores.length > 0 ? (
        <details className="group">
          <summary className="flex min-h-11 cursor-pointer items-center text-15 font-semibold text-ga-verde">
            Ver meses anteriores
          </summary>
          <ul className="m-0 flex list-none flex-col p-0">
            {anteriores.map((p) => (
              <li key={p.mes} className="flex flex-wrap items-baseline justify-between gap-2 border-b border-ga-linea-suave py-2.5 text-15 last:border-0">
                <span className="text-ga-texto-2">{nombreMes(p.mes)}</span>
                <span className="font-semibold tabular-nums text-ga-navy">{formatearPesos(p.valorAsociado)}</span>
                <span className="w-full text-13 text-ga-texto-3">Entrega: {formatearFechaConDia(p.fechaEntrega)}</span>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </section>
  );
}
