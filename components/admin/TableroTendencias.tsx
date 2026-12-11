"use client";

import { useState, type ReactNode } from "react";
import { GraficaMeses } from "@/components/admin/GraficaMeses";
import { IconoSeccion } from "@/components/admin/IconoSeccion";
import { formatearPesos } from "@/lib/cuenta";
import {
  buscarMes,
  conversionAfiliacion,
  mesAnterior,
  mesDeSemana,
  mesLargo,
  mesTitulo,
  PERIODOS_TENDENCIA,
  pesosCorto,
  porcentaje,
  recortarPeriodo,
  semanaCorta,
  semanaLarga,
  semanaTitulo,
  variacion,
  type MesTendencia,
  type PeriodoTendencia,
  type Variacion,
} from "@/lib/admin/tendencias";

const formatoConteo = (n: number) => Math.round(n).toLocaleString("es-CO");
const formatoEjeConteo = (n: number) =>
  Number.isInteger(n) ? n.toLocaleString("es-CO") : n.toLocaleString("es-CO", { maximumFractionDigits: 1 });

/** Altura máxima (px) de las mini barras de cada tarjeta. En px, no en %, por Safari viejo. */
const ALTO_MINI = 28;

type Indicador = {
  clave: string;
  etiqueta: string;
  /** null = no aplica ese mes (p. ej. conversión sin solicitudes). */
  valor: (m: MesTendencia) => number | null;
  formato: (n: number) => string;
  /** Cómo se escribe el cambio: en cifras, en pesos o en puntos porcentuales. */
  tipoCambio: "conteo" | "pesos" | "puntos";
  ayuda?: string;
};

const INDICADORES: Indicador[] = [
  { clave: "nuevos", etiqueta: "Asociados nuevos", valor: (m) => m.nuevosAsociados, formato: formatoConteo, tipoCambio: "conteo" },
  { clave: "solicitudes", etiqueta: "Solicitudes de afiliación", valor: (m) => m.afiliaciones, formato: formatoConteo, tipoCambio: "conteo" },
  {
    clave: "conversion",
    etiqueta: "Conversión de afiliación",
    valor: conversionAfiliacion,
    formato: porcentaje,
    tipoCambio: "puntos",
    ayuda: "Asociados nuevos ÷ solicitudes del mes",
  },
  { clave: "desembolsado", etiqueta: "Desembolsado", valor: (m) => m.montoDesembolsado, formato: formatearPesos, tipoCambio: "pesos" },
];

/** «▲ 3 (+25 %)», «▼ $ 1,2 M (−40 %)», «▲ 5 puntos», «= igual». */
function textoCambio(v: Variacion, tipo: Indicador["tipoCambio"]): string {
  if (Math.abs(v.diferencia) < 1e-9) return "= igual";
  const flecha = v.diferencia > 0 ? "▲" : "▼";
  const abs = Math.abs(v.diferencia);
  if (tipo === "puntos") {
    const puntos = Math.round(abs * 100);
    return `${flecha} ${puntos} ${puntos === 1 ? "punto" : "puntos"}`;
  }
  const cifra = tipo === "pesos" ? pesosCorto(abs) : formatoConteo(abs);
  if (v.relativa == null) return `${flecha} ${cifra}`;
  const signo = v.relativa > 0 ? "+" : "−";
  return `${flecha} ${cifra} (${signo}${porcentaje(Math.abs(v.relativa))})`;
}

/** Color del cambio: en estos cuatro indicadores subir es bueno. La flecha va siempre (no solo el color). */
function claseCambio(v: Variacion | null): string {
  if (!v || Math.abs(v.diferencia) < 1e-9) return "text-admin-texto-3";
  return v.diferencia > 0 ? "text-admin-verde-2" : "text-admin-rojo-2";
}

function Cambio({ v, tipo, contra }: { v: Variacion | null; tipo: Indicador["tipoCambio"]; contra: string }) {
  if (!v) return <span className="text-13 text-admin-texto-3">Sin dato para comparar con {contra}</span>;
  return (
    <span className="text-13">
      <strong className={`font-semibold ${claseCambio(v)}`}>{textoCambio(v, tipo)}</strong>
      <span className="text-admin-texto-3"> vs {contra}</span>
    </span>
  );
}

/** Mini gráfica de barras (sparkline) del periodo, con el mes elegido resaltado. */
function MiniBarras({ meses, valor, seleccionado }: { meses: MesTendencia[]; valor: Indicador["valor"]; seleccionado: string }) {
  const valores = meses.map((m) => valor(m) ?? 0);
  const maximo = Math.max(0, ...valores);
  return (
    <div aria-hidden="true" className="flex items-end gap-[2px]" style={{ height: ALTO_MINI }}>
      {meses.map((m, i) => {
        const v = valores[i];
        const alto = maximo <= 0 || v <= 0 ? 1 : Math.max(2, Math.round((v / maximo) * ALTO_MINI));
        return (
          <span
            key={m.mes}
            className={`block min-w-0 flex-1 rounded-t-[2px] ${m.mes === seleccionado ? "bg-admin-verde" : "bg-admin-borde"}`}
            style={{ height: alto }}
          />
        );
      })}
    </div>
  );
}

function TarjetaIndicador({
  ind,
  meses,
  todos,
  mes,
}: {
  ind: Indicador;
  meses: MesTendencia[];
  todos: MesTendencia[];
  mes: MesTendencia;
}) {
  const actual = ind.valor(mes);
  const previoMes = mesAnterior(mes.mes);
  const previo = buscarMes(todos, previoMes);
  const v = variacion(actual, previo ? ind.valor(previo) : null);
  return (
    <div className="flex min-w-0 flex-col gap-2 rounded-20 bg-admin-superficie px-5 py-4 shadow-[inset_0_0_0_1px_var(--ga-admin-borde-sutil)]">
      <span className="text-14 text-admin-texto-3" title={ind.ayuda}>{ind.etiqueta}</span>
      <span
        className={`font-display font-semibold leading-none tracking-cifra text-admin-texto ${ind.tipoCambio === "pesos" ? "text-30" : "text-38"}`}
      >
        {actual == null ? "—" : ind.formato(actual)}
      </span>
      <Cambio v={v} tipo={ind.tipoCambio} contra={previoMes ? mesLargo(previoMes).split(" ")[0] : "el mes anterior"} />
      {ind.ayuda ? <span className="text-12 text-admin-texto-3">{ind.ayuda}</span> : null}
      <MiniBarras meses={meses} valor={ind.valor} seleccionado={mes.mes} />
    </div>
  );
}

type FilaDetalle = { nombre: string; valor: (m: MesTendencia) => number | null; formato: (n: number) => string; tipo: Indicador["tipoCambio"] };

const FILAS_DETALLE: FilaDetalle[] = [
  { nombre: "Solicitudes de afiliación", valor: (m) => m.afiliaciones, formato: formatoConteo, tipo: "conteo" },
  { nombre: "Asociados nuevos", valor: (m) => m.nuevosAsociados, formato: formatoConteo, tipo: "conteo" },
  { nombre: "Conversión de afiliación", valor: conversionAfiliacion, formato: porcentaje, tipo: "puntos" },
  { nombre: "Crédito solicitado", valor: (m) => m.montoSolicitado, formato: formatearPesos, tipo: "pesos" },
  { nombre: "Crédito aprobado", valor: (m) => m.montoAprobado, formato: formatearPesos, tipo: "pesos" },
  { nombre: "Desembolsado", valor: (m) => m.montoDesembolsado, formato: formatearPesos, tipo: "pesos" },
];

/** Detalle del mes elegido frente al mes anterior y al mismo mes del año pasado. */
function DetalleMes({ todos, mes, esActual }: { todos: MesTendencia[]; mes: MesTendencia; esActual: boolean }) {
  const previo = buscarMes(todos, mesAnterior(mes.mes));
  const anioPasado = buscarMes(todos, mesAnterior(mes.mes, 12));
  const celda = (f: FilaDetalle, m: MesTendencia | null) => {
    if (!m) return <span className="text-admin-texto-3">—</span>;
    const x = f.valor(m);
    return x == null ? <span className="text-admin-texto-3">—</span> : f.formato(x);
  };
  const cambio = (f: FilaDetalle, m: MesTendencia | null) => {
    if (!m) return null;
    const v = variacion(f.valor(mes), f.valor(m));
    return v ? <span className={`block text-12 ${claseCambio(v)}`}>{textoCambio(v, f.tipo)}</span> : null;
  };
  return (
    <section aria-labelledby="detalle-mes" className="flex min-w-0 flex-col gap-3 rounded-20 bg-admin-superficie p-5">
      <div className="flex flex-col gap-1">
        <h2 id="detalle-mes" className="m-0 flex items-center gap-2.5 font-display text-18 font-semibold">
          <IconoSeccion seccion="historial" />
          Detalle de {mesLargo(mes.mes)}
        </h2>
        <p className="m-0 text-14 text-admin-texto-3">
          {esActual
            ? "El mes en curso va hasta hoy: compáralo con cuidado contra meses completos."
            : "Haz clic en otro mes de las gráficas para cambiar el detalle."}
        </p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-14">
          <caption className="sr-only">Detalle de {mesLargo(mes.mes)} comparado con el mes anterior y el mismo mes del año pasado</caption>
          <thead>
            <tr className="text-13 text-admin-texto-3">
              <th scope="col" className="py-2 pr-3 font-semibold">Cifra</th>
              <th scope="col" className="py-2 pr-3 text-right font-semibold text-admin-texto">{mesTitulo(mes.mes)}</th>
              <th scope="col" className="py-2 pr-3 text-right font-semibold">Mes anterior</th>
              <th scope="col" className="py-2 pr-3 text-right font-semibold">Mismo mes del año pasado</th>
            </tr>
          </thead>
          <tbody>
            {FILAS_DETALLE.map((f) => (
              <tr key={f.nombre} className="border-t border-admin-borde-sutil align-top">
                <th scope="row" className="py-2 pr-3 font-normal text-admin-texto-2">{f.nombre}</th>
                <td className="whitespace-nowrap py-2 pr-3 text-right font-semibold">{celda(f, mes)}</td>
                <td className="whitespace-nowrap py-2 pr-3 text-right">
                  {celda(f, previo)}
                  {cambio(f, previo)}
                </td>
                <td className="whitespace-nowrap py-2 pr-3 text-right">
                  {celda(f, anioPasado)}
                  {cambio(f, anioPasado)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="m-0 text-12 text-admin-texto-3">
        Las flechas dicen cuánto cambió {mesLargo(mes.mes)} frente a esa columna.
      </p>
    </section>
  );
}

/** Columnas de la tabla única (debajo de las gráficas). */
const COLUMNAS_TABLA: FilaDetalle[] = FILAS_DETALLE;

/**
 * Una sola tabla con todas las cifras del periodo (antes había un «Ver tabla»
 * por gráfica; Sebas pidió que se viera mejor y como botón). Ocupa todo el
 * ancho y se desplaza de lado en celular.
 */
function TablaCifras({
  puntos,
  porSemanas,
  resaltado,
}: {
  puntos: MesTendencia[];
  porSemanas: boolean;
  resaltado: string | null;
}) {
  const [abierta, setAbierta] = useState(false);
  const titulo = porSemanas ? semanaTitulo : mesTitulo;
  return (
    <section aria-label="Cifras en tabla" className="flex flex-col gap-3">
      <button
        type="button"
        aria-expanded={abierta}
        aria-controls="tabla-cifras"
        onClick={() => setAbierta((a) => !a)}
        className="flex h-11 items-center justify-center gap-2 self-start rounded-full bg-admin-superficie px-5 text-14 font-semibold text-admin-verde-2 shadow-[inset_0_0_0_1px_var(--ga-admin-borde)] outline-none transition-colors hover:bg-admin-superficie-2 hover:text-admin-texto focus-visible:shadow-[0_0_0_2px_var(--ga-admin-verde)]"
      >
        <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6">
          <rect x="1.5" y="2.5" width="13" height="11" rx="2" />
          <path d="M1.5 6.5h13M6 6.5v7" />
        </svg>
        {abierta ? "Ocultar la tabla" : `Ver las cifras en tabla (${porSemanas ? "por semana" : "por mes"})`}
        <svg
          aria-hidden="true"
          width="12"
          height="12"
          viewBox="0 0 12 12"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          className={`transition-transform ${abierta ? "rotate-180" : ""}`}
        >
          <path d="M2.5 4.5 6 8l3.5-3.5" />
        </svg>
      </button>
      {abierta ? (
        <div id="tabla-cifras" className="overflow-x-auto rounded-20 bg-admin-superficie p-3 sm:p-5">
          <table className="w-full min-w-[720px] border-collapse text-left text-14">
            <caption className="sr-only">Cifras {porSemanas ? "por semana" : "por mes"} del periodo elegido</caption>
            <thead>
              <tr className="text-13 text-admin-texto-3">
                <th scope="col" className="sticky left-0 bg-admin-superficie py-2 pr-4 font-semibold">{porSemanas ? "Semana" : "Mes"}</th>
                {COLUMNAS_TABLA.map((c) => (
                  <th key={c.nombre} scope="col" className="py-2 pr-4 text-right font-semibold">{c.nombre}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[...puntos].reverse().map((m) => (
                <tr key={m.mes} className={`border-t border-admin-borde-sutil ${m.mes === resaltado ? "bg-admin-superficie-2" : ""}`}>
                  <th scope="row" className={`sticky left-0 py-2 pr-4 font-normal text-admin-texto-2 ${m.mes === resaltado ? "bg-admin-superficie-2" : "bg-admin-superficie"}`}>
                    {titulo(m.mes)}
                  </th>
                  {COLUMNAS_TABLA.map((c) => {
                    const v = c.valor(m);
                    return (
                      <td key={c.nombre} className="whitespace-nowrap py-2 pr-4 text-right">
                        {v == null ? <span className="text-admin-texto-3">—</span> : c.formato(v)}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  );
}

function BotonPeriodo({ activo, onClick, children }: { activo: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={activo}
      onClick={onClick}
      className={`h-9 rounded-full px-3.5 text-13 font-semibold outline-none transition-colors focus-visible:shadow-[0_0_0_2px_var(--ga-admin-verde)] ${
        activo ? "bg-admin-verde text-admin-fondo" : "text-admin-texto-2 hover:bg-admin-superficie-2 hover:text-admin-texto"
      }`}
    >
      {children}
    </button>
  );
}

/**
 * Tablero interactivo de tendencias del Resumen (dic-2026):
 * periodo (3/6/12/24 meses), tarjetas con cambio frente al mes anterior y
 * mini gráfica, gráficas en las que se elige un mes y se prenden/apagan
 * series, y el detalle del mes elegido frente al mes anterior y al año pasado.
 * Todo con los datos de `admin_tendencias_resumen()` (sin SQL nuevo).
 */
export function TableroTendencias({ meses, semanas = null }: { meses: MesTendencia[] | null; semanas?: MesTendencia[] | null }) {
  const [periodo, setPeriodo] = useState<PeriodoTendencia>(12);
  const [elegido, setElegido] = useState<string | null>(null);
  const [semanaElegida, setSemanaElegida] = useState<string | null>(null);

  if (!meses) {
    return (
      <p className="m-0 rounded-20 bg-admin-superficie p-5 text-14 text-admin-texto-3">
        No pudimos cargar las gráficas de los últimos meses.
      </p>
    );
  }
  if (meses.length === 0) return null;

  const periodos = PERIODOS_TENDENCIA.filter((p, i) => p <= meses.length || i === 0);
  const visibles = recortarPeriodo(meses, periodo);
  const actual = meses[meses.length - 1];
  const mes = buscarMes(meses, elegido) ?? actual;
  const esActual = mes.mes === actual.mes;
  const prefijo = esActual ? "Este mes" : mesTitulo(mes.mes);
  const elegir = (m: string) => {
    setSemanaElegida(null);
    setElegido(m === actual.mes ? null : m);
  };

  // Vista de 3 meses por semanas (si la base ya tiene la función semanal).
  const porSemanas = periodo === 3 && !!semanas && semanas.length > 0;
  const puntos = porSemanas && semanas ? semanas : visibles;
  const ultimaSemana = semanas && semanas.length > 0 ? semanas[semanas.length - 1].mes : null;
  const resaltado = porSemanas ? semanaElegida ?? (esActual ? ultimaSemana : null) : mes.mes;
  const elegirSemana = (lunes: string) => {
    const delMes = mesDeSemana(lunes);
    setElegido(delMes && delMes !== actual.mes ? delMes : null);
    setSemanaElegida(lunes);
  };
  const etiquetas = porSemanas
    ? { etiquetaCorta: semanaCorta, etiquetaLarga: semanaLarga, etiquetaTitulo: semanaTitulo }
    : {};
  const tramo = porSemanas ? `últimas ${puntos.length} semanas` : `últimos ${visibles.length} meses`;

  return (
    <section aria-labelledby="tendencias" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h2 id="tendencias" className="m-0 font-display text-22 font-semibold">Tendencias</h2>
          <p className="m-0 text-14 text-admin-texto-3" aria-live="polite">
            Mostrando <strong className="text-admin-texto">{mesLargo(mes.mes)}</strong>
            {esActual ? " (mes en curso)" : null}
            {porSemanas ? " · gráficas por semana" : null}
            {!esActual ? (
              <>
                {" · "}
                <button
                  type="button"
                  onClick={() => elegir(actual.mes)}
                  className="bg-transparent p-0 font-semibold text-admin-verde-2 underline-offset-2 hover:underline"
                >
                  Volver al mes en curso
                </button>
              </>
            ) : null}
          </p>
        </div>
        <div role="group" aria-label="Periodo de las gráficas" className="flex gap-1 rounded-full bg-admin-superficie p-1">
          {periodos.map((p) => (
            <BotonPeriodo key={p} activo={p === periodo} onClick={() => setPeriodo(p)}>
              {p} meses
            </BotonPeriodo>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 lg:gap-4">
        {INDICADORES.map((ind) => (
          <TarjetaIndicador key={ind.clave} ind={ind} meses={visibles} todos={meses} mes={mes} />
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <GraficaMeses
          id="tendencia-creditos"
          titulo={`Créditos · ${tramo}`}
          icono={<IconoSeccion seccion="creditos" />}
          meses={puntos}
          series={[
            { nombre: "Solicitado", claseColor: "bg-admin-serie-1", valor: (m) => m.montoSolicitado },
            { nombre: "Desembolsado", claseColor: "bg-admin-serie-2", valor: (m) => m.montoDesembolsado },
          ]}
          extras={[{ nombre: "Aprobado", valor: (m) => m.montoAprobado }]}
          formato={formatearPesos}
          formatoEje={pesosCorto}
          seleccionado={resaltado}
          onSeleccionar={porSemanas ? elegirSemana : elegir}
          {...etiquetas}
          resumen={<>{prefijo}: <strong className="text-admin-texto">{formatearPesos(mes.montoDesembolsado)}</strong> desembolsado</>}
        />
        <GraficaMeses
          id="tendencia-afiliaciones"
          titulo={`Afiliaciones · ${tramo}`}
          icono={<IconoSeccion seccion="afiliaciones" />}
          meses={puntos}
          series={[
            { nombre: "Solicitudes recibidas", claseColor: "bg-admin-serie-1", valor: (m) => m.afiliaciones },
            { nombre: "Asociados nuevos", claseColor: "bg-admin-serie-2", valor: (m) => m.nuevosAsociados },
          ]}
          formato={formatoConteo}
          formatoEje={formatoEjeConteo}
          seleccionado={resaltado}
          onSeleccionar={porSemanas ? elegirSemana : elegir}
          {...etiquetas}
          resumen={<>{prefijo}: <strong className="text-admin-texto">{formatoConteo(mes.nuevosAsociados)}</strong> asociados nuevos</>}
        />
      </div>

      <TablaCifras puntos={puntos} porSemanas={porSemanas} resaltado={resaltado} />

      <DetalleMes todos={meses} mes={mes} esActual={esActual} />
    </section>
  );
}
