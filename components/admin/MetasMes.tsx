"use client";

import { useActionState, useState } from "react";
import { useAvisoGuardado } from "@/components/admin/AvisoGuardado";
import { guardarMetaMes, type EstadoMetas } from "@/app/admin/actions-metas";
import { IconoSeccion } from "@/components/admin/IconoSeccion";
import { formatearPesos } from "@/lib/cuenta";
import { avanceMeta, type MetasMes as DatosMetas } from "@/lib/admin/tableroExtra";
import { mesLargo, porcentaje } from "@/lib/admin/tendencias";

const VACIO: EstadoMetas = {};

const TEXTO_ESTADO = {
  cumplida: { texto: "Meta cumplida", clase: "bg-admin-verde-fondo text-admin-verde-2" },
  adelante: { texto: "Vas adelante", clase: "bg-admin-verde-fondo text-admin-verde-2" },
  en_ritmo: { texto: "Vas al ritmo", clase: "bg-admin-azul-fondo text-admin-azul" },
  atras: { texto: "Vas atrasado", clase: "bg-admin-ambar-fondo text-admin-ambar" },
} as const;

/**
 * Barra con meta (bullet graph, Stephen Few): el relleno es lo logrado, la
 * línea vertical es lo que se esperaría a este día del mes. Anchos en %
 * (los anchos sí funcionan en Safari viejo; las alturas en % no).
 */
function BarraMeta({
  etiqueta,
  logrado,
  meta,
  dia,
  diasMes,
  formato,
}: {
  etiqueta: string;
  logrado: number;
  meta: number;
  dia: number;
  diasMes: number;
  formato: (n: number) => string;
}) {
  const a = avanceMeta(logrado, meta, dia, diasMes);
  const estado = TEXTO_ESTADO[a.estado];
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-14 text-admin-texto-2">{etiqueta}</span>
        <span className={`rounded-full px-2.5 py-0.5 text-12 font-semibold ${estado.clase}`}>{estado.texto}</span>
      </div>
      <span className="font-display text-26 font-semibold leading-none tracking-cifra text-admin-texto">
        {formato(logrado)}
        <span className="text-16 text-admin-texto-3"> de {formato(meta)}</span>
      </span>
      <div
        role="img"
        aria-label={`${etiqueta}: ${formato(logrado)} de ${formato(meta)} (${porcentaje(a.avance)}). A este punto del mes se esperaría ${porcentaje(a.esperado)}.`}
        className="relative h-3 rounded-full bg-admin-fondo"
      >
        <div
          className={`h-3 rounded-full ${a.estado === "atras" ? "bg-admin-ambar" : "bg-admin-verde"}`}
          style={{ width: `${Math.min(100, a.avance * 100)}%` }}
        />
        <span
          aria-hidden="true"
          title="Ritmo esperado a hoy"
          className="absolute -top-1 h-5 w-[2px] rounded-full bg-admin-texto"
          style={{ left: `calc(${a.esperado * 100}% - 1px)` }}
        />
      </div>
      <span className="text-13 text-admin-texto-3">
        Vas en {porcentaje(a.avance)} · a hoy (día {dia} de {diasMes}) se esperaría {porcentaje(a.esperado)}
      </span>
    </div>
  );
}

/** Mejora D9: metas del mes en curso. El admin las pone o cambia aquí mismo. */
export function MetasMes({ metas, puedeEditar }: { metas: DatosMetas | null; puedeEditar: boolean }) {
  const [editando, setEditando] = useState(false);
  // Al guardar bien se cierra el formulario (sin efecto: dentro de la acción).
  const [estado, accion, enviando] = useActionState(async (previo: EstadoMetas, datos: FormData) => {
    const r = await guardarMetaMes(previo, datos);
    if (r.mensaje) setEditando(false);
    return r;
  }, VACIO);
  useAvisoGuardado(estado.mensaje);

  if (!metas) return null;
  const hayMetas = metas.metaAsociados !== null || metas.metaDesembolsos !== null;
  const nombreMes = mesLargo(metas.mes).split(" ")[0];

  return (
    <section aria-labelledby="metas-mes" className="flex flex-col gap-4 rounded-20 bg-admin-superficie p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="metas-mes" className="m-0 flex items-center gap-2.5 font-display text-18 font-semibold">
          <IconoSeccion seccion="resumen" />
          Metas de {nombreMes}
        </h2>
        {puedeEditar && !editando ? (
          <button
            type="button"
            onClick={() => setEditando(true)}
            className="flex h-9 items-center rounded-full px-4 text-13 font-semibold text-admin-verde-2 shadow-[inset_0_0_0_1px_var(--ga-admin-borde)] outline-none hover:bg-admin-superficie-2 focus-visible:shadow-[0_0_0_2px_var(--ga-admin-verde)]"
          >
            {hayMetas ? "Cambiar metas" : "Poner metas"}
          </button>
        ) : null}
      </div>

      {estado.mensaje ? (
        <p role="status" className="m-0 text-14 text-admin-verde-2">{estado.mensaje}</p>
      ) : null}

      {editando ? (
        <form action={accion} className="flex flex-col gap-3 rounded-16 bg-admin-superficie-2 p-4">
          <input type="hidden" name="mes" value={metas.mes} />
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5 text-14 text-admin-texto-2">
              Asociados nuevos en {nombreMes}
              <input
                name="meta_asociados"
                inputMode="numeric"
                defaultValue={metas.metaAsociados ?? ""}
                placeholder="Ej.: 30"
                className="h-11 rounded-12 bg-admin-fondo px-3.5 text-16 text-admin-texto shadow-[inset_0_0_0_1px_var(--ga-admin-borde)] outline-none focus-visible:shadow-[inset_0_0_0_1.5px_var(--ga-admin-verde)]"
              />
            </label>
            <label className="flex flex-col gap-1.5 text-14 text-admin-texto-2">
              Desembolsos en {nombreMes} (pesos)
              <input
                name="meta_desembolsos"
                inputMode="numeric"
                defaultValue={metas.metaDesembolsos ?? ""}
                placeholder="Ej.: 50.000.000"
                className="h-11 rounded-12 bg-admin-fondo px-3.5 text-16 text-admin-texto shadow-[inset_0_0_0_1px_var(--ga-admin-borde)] outline-none focus-visible:shadow-[inset_0_0_0_1.5px_var(--ga-admin-verde)]"
              />
            </label>
          </div>
          <p className="m-0 text-13 text-admin-texto-3">Deja una casilla vacía si no quieres meta para eso. Las dos vacías quitan la meta.</p>
          {estado.error ? <p role="alert" className="m-0 text-14 text-admin-rojo-2">{estado.error}</p> : null}
          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={enviando}
              className="flex h-11 items-center rounded-full bg-admin-verde px-5 text-14 font-semibold text-admin-fondo disabled:opacity-60"
            >
              {enviando ? "Guardando…" : "Guardar metas"}
            </button>
            <button
              type="button"
              onClick={() => setEditando(false)}
              className="flex h-11 items-center rounded-full px-5 text-14 font-semibold text-admin-texto-2 shadow-[inset_0_0_0_1px_var(--ga-admin-borde)] hover:bg-admin-superficie"
            >
              Cancelar
            </button>
          </div>
        </form>
      ) : null}

      {hayMetas ? (
        <div className="grid gap-5 lg:grid-cols-2 lg:gap-8">
          {metas.metaAsociados !== null ? (
            <BarraMeta
              etiqueta="Asociados nuevos"
              logrado={metas.asociados}
              meta={metas.metaAsociados}
              dia={metas.dia}
              diasMes={metas.diasMes}
              formato={(n) => Math.round(n).toLocaleString("es-CO")}
            />
          ) : null}
          {metas.metaDesembolsos !== null ? (
            <BarraMeta
              etiqueta="Desembolsado"
              logrado={metas.desembolsado}
              meta={metas.metaDesembolsos}
              dia={metas.dia}
              diasMes={metas.diasMes}
              formato={formatearPesos}
            />
          ) : null}
        </div>
      ) : editando ? null : (
        <p className="m-0 text-14 text-admin-texto-3">
          {puedeEditar
            ? `No hay metas para ${nombreMes}. Pon cuántos asociados nuevos y cuánto desembolso esperan este mes y aquí verás si van en camino.`
            : `El administrador no ha puesto metas para ${nombreMes}.`}
        </p>
      )}
    </section>
  );
}
