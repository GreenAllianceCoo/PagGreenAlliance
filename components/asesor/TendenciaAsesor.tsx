"use client";

import { useState } from "react";
import { cx } from "@/components/ui/cx";
import { mesCorto, mesTitulo } from "@/lib/admin/tendencias";
import { cambioVsAnterior, tasaAprobacion, type MesAsesor } from "@/lib/asesor/tendencia";

type Serie = "afiliaciones" | "aprobadas" | "operando" | "desembolsos";

const SERIES: { clave: Serie; nombre: string; ayuda: string }[] = [
  { clave: "afiliaciones", nombre: "Afiliaciones", ayuda: "solicitudes que llegaron con tu nombre" },
  { clave: "aprobadas", nombre: "Aprobadas", ayuda: "de esas solicitudes, las que se aprobaron" },
  { clave: "operando", nombre: "A operando", ayuda: "clientes tuyos que pasaron a «Operando»" },
  { clave: "desembolsos", nombre: "Créditos", ayuda: "créditos desembolsados a tus clientes" },
];

/** Alto del área de barras en px (Safari viejo calcula mal alturas en %). */
const ALTO = 120;

/**
 * P7 · «Tus últimos 6 meses»: barras por mes de una medida a la vez (botones
 * arriba) y, al tocar un mes, el detalle de ese mes contra el anterior.
 * Solo conteos de su cartera.
 */
export function TendenciaAsesor({ meses }: { meses: MesAsesor[] }) {
  const [serie, setSerie] = useState<Serie>("afiliaciones");
  const [elegido, setElegido] = useState(meses.length - 1);
  const info = SERIES.find((s) => s.clave === serie) ?? SERIES[0];
  const maximo = Math.max(1, ...meses.map((m) => m[serie]));
  const mes = meses[elegido] ?? meses[meses.length - 1];
  const anterior = elegido > 0 ? meses[elegido - 1] : null;
  const tasa = tasaAprobacion(meses);

  return (
    <section
      aria-labelledby="tendencia-asesor"
      className="flex flex-col gap-4 rounded-20 bg-ga-superficie p-5 lg:rounded-26 lg:px-6 lg:py-6"
    >
      <div className="flex flex-col gap-1">
        <h2 id="tendencia-asesor" className="m-0 text-14 font-semibold text-ga-texto-3">
          Tus últimos {meses.length} meses
        </h2>
        {tasa !== null ? (
          <p className="m-0 text-15 text-ga-texto-2">
            Se aprobó el <strong className="text-ga-texto">{tasa} %</strong> de las afiliaciones que trajiste.
          </p>
        ) : null}
      </div>

      <div role="group" aria-label="Qué medir" className="flex flex-wrap gap-2">
        {SERIES.map((s) => (
          <button
            key={s.clave}
            type="button"
            aria-pressed={serie === s.clave}
            onClick={() => setSerie(s.clave)}
            className={cx(
              "inline-flex min-h-10 items-center rounded-full px-3.5 text-14 font-semibold transition-colors",
              serie === s.clave
                ? "bg-ga-verde text-white"
                : "bg-ga-fondo-suave text-ga-texto-2 hover:text-ga-texto",
            )}
          >
            {s.nombre}
          </button>
        ))}
      </div>
      <p className="m-0 text-13 text-ga-texto-3">Cada barra: {info.ayuda}. Toca un mes para ver el detalle.</p>

      <ol className="m-0 flex list-none items-end gap-2 p-0" style={{ height: ALTO + 44 }}>
        {meses.map((m, i) => {
          const valor = m[serie];
          const alto = valor === 0 ? 3 : Math.max(6, Math.round((valor / maximo) * ALTO));
          const activo = i === elegido;
          return (
            <li key={m.mes} className="flex flex-1 flex-col items-center">
              <button
                type="button"
                onClick={() => setElegido(i)}
                aria-pressed={activo}
                aria-label={`${mesTitulo(m.mes)}: ${valor} ${info.nombre.toLowerCase()}`}
                className="group flex w-full flex-col items-center gap-1 rounded-12 pb-1 pt-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ga-verde"
              >
                <span className={cx("text-13 font-semibold", activo ? "text-ga-texto" : "text-ga-texto-3")}>{valor}</span>
                <span
                  aria-hidden="true"
                  className={cx(
                    "block w-full max-w-[44px] rounded-t-6 transition-colors",
                    activo ? "bg-ga-verde" : "bg-ga-verde-claro group-hover:bg-ga-verde-borde-pendiente",
                  )}
                  style={{ height: alto }}
                />
                <span className={cx("text-13", activo ? "font-semibold text-ga-texto" : "text-ga-texto-3")}>
                  {mesCorto(m.mes)}
                </span>
              </button>
            </li>
          );
        })}
      </ol>

      {mes ? (
        <div aria-live="polite" className="flex flex-col gap-2 rounded-16 bg-ga-fondo-suave p-4">
          <h3 className="m-0 text-15 font-semibold text-ga-texto">{mesTitulo(mes.mes)}</h3>
          <dl className="m-0 grid grid-cols-2 gap-x-4 gap-y-2 lg:grid-cols-4">
            {SERIES.map((s) => {
              const cambio = anterior ? cambioVsAnterior(mes[s.clave], anterior[s.clave]) : null;
              return (
                <div key={s.clave} className="flex flex-col">
                  <dt className="text-13 text-ga-texto-3">{s.nombre}</dt>
                  <dd className="m-0 flex items-baseline gap-1.5">
                    <span className="font-display text-22 font-semibold text-ga-navy">{mes[s.clave]}</span>
                    {cambio && anterior ? (
                      <span
                        className={cx(
                          "text-13 font-semibold",
                          cambio.tono === "sube" && "text-ga-verde",
                          cambio.tono === "baja" && "text-ga-error",
                          cambio.tono === "igual" && "text-ga-texto-3",
                        )}
                      >
                        {cambio.tono === "igual" ? `igual que ${mesCorto(anterior.mes)}` : `${cambio.texto} vs. ${mesCorto(anterior.mes)}`}
                      </span>
                    ) : null}
                  </dd>
                </div>
              );
            })}
          </dl>
        </div>
      ) : null}
    </section>
  );
}
