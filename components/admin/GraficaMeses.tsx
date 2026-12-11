"use client";

import { useState, type ReactNode } from "react";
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
  /** Línea bajo el título (p. ej. el total del mes elegido). */
  resumen?: ReactNode;
  /** Mes resaltado ('AAAA-MM'). */
  seleccionado?: string | null;
  /** Clic (o Enter) en un mes. Sin esto la gráfica solo muestra la ayuda. */
  onSeleccionar?: (mes: string) => void;
};

/**
 * Gráfica de barras agrupadas por mes, en HTML y CSS (sin librería): funciona
 * en Safari viejo, toma los colores del admin oscuro y no agrega peso al sitio.
 * - La ayuda aparece al pasar el mouse o al enfocar con el teclado.
 * - Clic en un mes => lo elige (el Resumen muestra su detalle).
 * - Clic en la leyenda => prende o apaga esa serie (siempre queda al menos una).
 * - «Ver tabla» deja leer todas las cifras sin la gráfica.
 */
export function GraficaMeses({
  id,
  titulo,
  icono,
  meses,
  series,
  formato,
  formatoEje,
  extras = [],
  resumen,
  seleccionado = null,
  onSeleccionar,
}: Props) {
  const [ocultas, setOcultas] = useState<string[]>([]);
  const visibles = series.filter((s) => !ocultas.includes(s.nombre));
  const alternar = (nombre: string) =>
    setOcultas((prev) =>
      prev.includes(nombre) ? prev.filter((n) => n !== nombre) : visibles.length > 1 ? [...prev, nombre] : prev,
    );

  const maximo = Math.max(0, ...meses.flatMap((m) => visibles.map((s) => s.valor(m))));
  const tope = topeEje(maximo);
  const alto = (v: number) => (v <= 0 ? 0 : Math.max(2, Math.round((v / tope) * ALTO)));
  const filasAyuda = (m: MesTendencia) => [
    ...series.map((s) => ({ nombre: s.nombre, valor: s.valor(m), claseColor: s.claseColor as string | null })),
    ...extras.map((e) => ({ nombre: e.nombre, valor: e.valor(m), claseColor: null })),
  ];
  // Con muchos meses no caben todos los nombres: uno de cada `paso` (siempre el último).
  const paso = Math.max(1, Math.ceil(meses.length / 12));
  const ultimo = meses.length - 1;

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
        <ul className="m-0 flex list-none flex-wrap gap-2 p-0 text-13" aria-label="Series (clic para mostrar u ocultar)">
          {series.map((s) => {
            const activa = !ocultas.includes(s.nombre);
            return (
              <li key={s.nombre}>
                <button
                  type="button"
                  aria-pressed={activa}
                  onClick={() => alternar(s.nombre)}
                  title={activa ? `Ocultar ${s.nombre}` : `Mostrar ${s.nombre}`}
                  className={`flex h-8 items-center gap-1.5 rounded-full px-3 font-semibold outline-none transition-colors focus-visible:shadow-[0_0_0_2px_var(--ga-admin-verde)] ${
                    activa
                      ? "bg-admin-superficie-2 text-admin-texto-2 hover:text-admin-texto"
                      : "text-admin-texto-3 line-through shadow-[inset_0_0_0_1px_var(--ga-admin-borde-sutil)] hover:text-admin-texto-2"
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`inline-block h-2.5 w-2.5 rounded-[3px] ${activa ? s.claseColor : "bg-admin-borde"}`}
                  />
                  {s.nombre}
                </button>
              </li>
            );
          })}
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
              const elegido = m.mes === seleccionado;
              const lado = i < 3 ? "left-0" : i >= meses.length - 3 ? "right-0" : "left-1/2 -translate-x-1/2";
              const etiqueta = `${mesLargo(m.mes)}: ${filas.map((f) => `${f.nombre} ${formato(f.valor)}`).join(", ")}`;
              return (
                <li
                  key={m.mes}
                  className={`group relative flex min-w-0 flex-1 items-end justify-center gap-[2px] rounded-[6px] ${
                    elegido ? "bg-admin-superficie-2 shadow-[inset_0_-2px_0_var(--ga-admin-verde)]" : "hover:bg-admin-superficie-2"
                  }`}
                >
                  {visibles.map((s, j) => (
                    <span
                      key={s.nombre}
                      aria-hidden="true"
                      className={`block w-full max-w-[14px] origin-bottom rounded-t-[4px] motion-safe:animate-ga-barra-y ${s.claseColor}`}
                      style={{ height: alto(s.valor(m)), animationDelay: `${i * 30 + j * 15}ms` }}
                    />
                  ))}
                  {onSeleccionar ? (
                    <button
                      type="button"
                      aria-pressed={elegido}
                      aria-label={etiqueta}
                      onClick={() => onSeleccionar(m.mes)}
                      className="absolute inset-0 cursor-pointer rounded-[6px] bg-transparent outline-none focus-visible:shadow-[0_0_0_2px_var(--ga-admin-verde)]"
                    />
                  ) : (
                    <span tabIndex={0} aria-label={etiqueta} className="absolute inset-0 rounded-[6px] outline-none focus-visible:shadow-[0_0_0_2px_var(--ga-admin-verde)]" />
                  )}
                  <div
                    aria-hidden="true"
                    className={`pointer-events-none absolute bottom-full z-10 mb-2 hidden w-max min-w-[11rem] flex-col gap-1 rounded-12 bg-admin-menu px-3 py-2 text-13 shadow-[0_8px_24px_rgba(0,0,0,.45),inset_0_0_0_1px_var(--ga-admin-borde)] group-hover:flex group-focus-within:flex ${lado}`}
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
                    {onSeleccionar ? <span className="text-12 text-admin-texto-3">Clic para ver el detalle</span> : null}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        <div />
        <ul className="m-0 mt-1.5 flex list-none gap-1 p-0 text-12 text-admin-texto-3" aria-hidden="true">
          {meses.map((m, i) => {
            const toca = (ultimo - i) % paso === 0;
            // En celular cabe la mitad: uno de cada 2·paso.
            const tocaCelular = (ultimo - i) % (paso * 2) === 0;
            return (
              <li key={m.mes} className={`min-w-0 flex-1 text-center ${m.mes === seleccionado ? "font-semibold text-admin-texto" : ""}`}>
                {toca ? <span className={tocaCelular ? "" : "hidden sm:inline"}>{mesCorto(m.mes)}</span> : null}
              </li>
            );
          })}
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
                <tr key={m.mes} className={`border-t border-admin-borde-sutil ${m.mes === seleccionado ? "bg-admin-superficie-2" : ""}`}>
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
