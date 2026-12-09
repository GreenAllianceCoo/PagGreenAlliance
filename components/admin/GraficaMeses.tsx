import type { ReactNode } from "react";
import { mesCorto, mesLargo, mesTitulo, topeEje, type MesTendencia } from "@/lib/admin/tendencias";

/** Alto del área de barras en px. Las barras se miden en px (no en %) porque Safari viejo calcula mal alturas en %. */
const ALTO = 176;

export type SerieGrafica = {
  nombre: string;
  /** Clase de fondo de la barra y su muestra en la leyenda (tokens --ga-admin-serie-*). */
  claseColor: string;
  valor: (m: MesTendencia) => number;
};

type Props = {
  id: string;
  titulo: string;
  icono?: ReactNode;
  meses: MesTendencia[];
  /** Una o dos series, en el mismo orden en todas las gráficas (color fijo por serie). */
  series: SerieGrafica[];
  /** Cifra completa (ayuda y tabla). */
  formato: (n: number) => string;
  /** Cifra corta del eje. */
  formatoEje: (n: number) => string;
  /** Filas que solo van en la ayuda y en la tabla (no se dibujan). */
  extras?: { nombre: string; valor: (m: MesTendencia) => number }[];
  /** Línea bajo el título (p. ej. el total del mes en curso). */
  resumen?: ReactNode;
};

/**
 * Gráfica de barras agrupadas por mes, en HTML y CSS (sin librería): funciona
 * en Safari 14, toma los colores del admin oscuro y no agrega peso al sitio.
 * La ayuda aparece al pasar el mouse o al enfocar con el teclado; la tabla
 * («Ver tabla») deja leer todas las cifras sin la gráfica.
 */
export function GraficaMeses({ id, titulo, icono, meses, series, formato, formatoEje, extras = [], resumen }: Props) {
  const maximo = Math.max(0, ...meses.flatMap((m) => series.map((s) => s.valor(m))));
  const tope = topeEje(maximo);
  const alto = (v: number) => (v <= 0 ? 0 : Math.max(2, Math.round((v / tope) * ALTO)));
  const filasAyuda = (m: MesTendencia) => [
    ...series.map((s) => ({ nombre: s.nombre, valor: s.valor(m), claseColor: s.claseColor as string | null })),
    ...extras.map((e) => ({ nombre: e.nombre, valor: e.valor(m), claseColor: null })),
  ];

  return (
    <section aria-labelledby={id} className="flex min-w-0 flex-col gap-3 rounded-20 bg-admin-superficie p-5">
      <div className="flex flex-col gap-1">
        <h2 id={id} className="m-0 flex items-center gap-2.5 font-display text-18 font-semibold">
          {icono}
          {titulo}
        </h2>
        {resumen ? <p className="m-0 text-14 text-admin-texto-3">{resumen}</p> : null}
      </div>

      {series.length > 1 ? (
        <ul className="m-0 flex list-none flex-wrap gap-x-4 gap-y-1 p-0 text-13 text-admin-texto-2" aria-label="Convenciones">
          {series.map((s) => (
            <li key={s.nombre} className="flex items-center gap-1.5">
              <span aria-hidden="true" className={`inline-block h-2.5 w-2.5 rounded-[3px] ${s.claseColor}`} />
              {s.nombre}
            </li>
          ))}
        </ul>
      ) : null}

      <div className="grid grid-cols-[3.75rem_minmax(0,1fr)] gap-x-2">
        {/* Eje: tope, mitad y cero. */}
        <div className="relative text-12 text-admin-texto-3" style={{ height: ALTO }} aria-hidden="true">
          <span className="absolute right-0 top-0 -translate-y-1/2 whitespace-nowrap">{formatoEje(tope)}</span>
          <span className="absolute right-0 top-1/2 -translate-y-1/2 whitespace-nowrap">{formatoEje(tope / 2)}</span>
          <span className="absolute bottom-0 right-0 translate-y-1/2 whitespace-nowrap">{formatoEje(0)}</span>
        </div>

        <div className="relative" style={{ height: ALTO }}>
          <div aria-hidden="true" className="absolute inset-x-0 top-0 h-px bg-admin-borde-sutil" />
          <div aria-hidden="true" className="absolute inset-x-0 top-1/2 h-px bg-admin-borde-sutil" />
          <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-px bg-admin-borde" />
          <ul className="absolute inset-0 m-0 flex list-none gap-1 p-0">
            {meses.map((m, i) => {
              const filas = filasAyuda(m);
              const lado = i < 3 ? "left-0" : i >= meses.length - 3 ? "right-0" : "left-1/2 -translate-x-1/2";
              return (
                <li
                  key={m.mes}
                  tabIndex={0}
                  aria-label={`${mesLargo(m.mes)}: ${filas.map((f) => `${f.nombre} ${formato(f.valor)}`).join(", ")}`}
                  className="group relative flex min-w-0 flex-1 items-end justify-center gap-[2px] rounded-[6px] outline-none hover:bg-admin-superficie-2 focus-visible:bg-admin-superficie-2 focus-visible:shadow-[0_0_0_2px_var(--ga-admin-verde)]"
                >
                  {series.map((s, j) => (
                    <span
                      key={s.nombre}
                      aria-hidden="true"
                      className={`block w-full max-w-[14px] origin-bottom rounded-t-[4px] motion-safe:animate-ga-barra-y ${s.claseColor}`}
                      style={{ height: alto(s.valor(m)), animationDelay: `${i * 30 + j * 15}ms` }}
                    />
                  ))}
                  <div
                    aria-hidden="true"
                    className={`pointer-events-none absolute bottom-full z-10 mb-2 hidden w-max min-w-[11rem] flex-col gap-1 rounded-12 bg-admin-menu px-3 py-2 text-13 shadow-[0_8px_24px_rgba(0,0,0,.45),inset_0_0_0_1px_var(--ga-admin-borde)] group-hover:flex group-focus:flex ${lado}`}
                  >
                    <span className="font-semibold text-admin-texto-2">{mesTitulo(m.mes)}</span>
                    {filas.map((f) => (
                      <span key={f.nombre} className="flex items-center gap-2">
                        {f.claseColor ? (
                          <span className={`inline-block h-[2px] w-3 ${f.claseColor}`} />
                        ) : (
                          <span className="inline-block w-3" />
                        )}
                        <strong className="text-admin-texto">{formato(f.valor)}</strong>
                        <span className="text-admin-texto-3">{f.nombre}</span>
                      </span>
                    ))}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        <div />
        <ul className="m-0 mt-1.5 flex list-none gap-1 p-0 text-12 text-admin-texto-3" aria-hidden="true">
          {meses.map((m, i) => (
            <li key={m.mes} className="min-w-0 flex-1 text-center">
              {/* En celular solo cabe un mes de por medio; siempre se ve el último. */}
              <span className={i % 2 === (meses.length - 1) % 2 ? "" : "hidden sm:inline"}>{mesCorto(m.mes)}</span>
            </li>
          ))}
        </ul>
      </div>

      <details className="text-13">
        <summary className="cursor-pointer font-semibold text-admin-verde-2">Ver tabla</summary>
        <div className="mt-2 overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <caption className="sr-only">{titulo}</caption>
            <thead>
              <tr className="text-admin-texto-3">
                <th scope="col" className="py-1.5 pr-3 font-semibold">Mes</th>
                {[...series, ...extras].map((s) => (
                  <th key={s.nombre} scope="col" className="py-1.5 pr-3 text-right font-semibold">{s.nombre}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {meses.map((m) => (
                <tr key={m.mes} className="border-t border-admin-borde-sutil">
                  <th scope="row" className="py-1.5 pr-3 font-normal text-admin-texto-2">{mesTitulo(m.mes)}</th>
                  {[...series, ...extras].map((s) => (
                    <td key={s.nombre} className="whitespace-nowrap py-1.5 pr-3 text-right">{formato(s.valor(m))}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}
