"use client";

import { useState, type ReactNode } from "react";
import { IconoSeccion } from "@/components/admin/IconoSeccion";
import { IconoOjo } from "@/components/ui/Iconos";
import { PERIODOS_VISITAS, type DiasVisitas, type FilaVisitas, type ResultadoVisitas } from "@/lib/admin/visitas";

const conteo = (n: number) => Math.round(n).toLocaleString("es-CO");
const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const DIAS = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
/** 'AAAA-MM-DD' → «mar 9 dic». Sin Intl de fechas por Safari viejo. */
function diaCorto(iso: string): string {
  const d = new Date(`${iso}T12:00:00Z`);
  return `${DIAS[d.getUTCDay()]} ${d.getUTCDate()} ${MESES[d.getUTCMonth()]}`;
}
/** Alto máximo de las barras por día, en px (no en %, por Safari viejo). */
const ALTO = 96;

function Caja({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section aria-labelledby={`visitas-${titulo}`} className="flex min-w-0 flex-col gap-2.5 rounded-16 bg-admin-superficie-2 px-4 py-3.5">
      <h3 id={`visitas-${titulo}`} className="m-0 text-14 font-semibold text-admin-texto-2">
        {titulo}
      </h3>
      {children}
    </section>
  );
}

function Lista({ filas, total, vacio }: { filas: FilaVisitas[]; total: number; vacio: string }) {
  if (filas.length === 0) return <p className="m-0 text-13 text-admin-texto-3">{vacio}</p>;
  const max = Math.max(1, ...filas.map((f) => f.visitantes || f.vistas));
  // Un visitante puede llegar por dos caminos: el % se calcula sobre el mayor de los dos totales (nunca pasa de 100).
  const base = Math.max(total, filas.reduce((s, f) => s + (f.visitantes || f.vistas), 0));
  return (
    <ul className="m-0 flex list-none flex-col gap-2 p-0">
      {filas.map((f, i) => {
        const valor = f.visitantes || f.vistas;
        const parte = total > 0 && base > 0 ? Math.round((valor / base) * 100) : null;
        return (
          <li key={f.etiqueta} className="flex flex-col gap-1">
            <div className="flex items-baseline justify-between gap-3 text-13">
              <span className="min-w-0 truncate text-admin-texto" title={f.clave && f.clave !== f.etiqueta ? f.clave : undefined}>
                {f.etiqueta}
              </span>
              <span className="shrink-0 font-semibold text-admin-texto">
                {conteo(valor)}
                {parte != null ? <span className="font-normal text-admin-texto-3"> · {parte} %</span> : null}
              </span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-admin-fondo" aria-hidden="true">
              <div
                className="h-full origin-left rounded-full bg-admin-verde motion-safe:animate-ga-barra"
                style={{ width: `${(valor / max) * 100}%`, animationDelay: `${i * 50}ms` }}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function Mensaje({ children }: { children: ReactNode }) {
  return (
    <section aria-labelledby="visitas-sitio" className="flex flex-col gap-2 rounded-20 bg-admin-superficie p-5">
      <h2 id="visitas-sitio" className="m-0 flex items-center gap-2.5 font-display text-18 font-semibold">
        <IconoSeccion seccion="plataforma" icono={IconoOjo} />
        Visitas a la página
      </h2>
      <div className="flex flex-col gap-1.5 text-14 text-admin-texto-2">{children}</div>
    </section>
  );
}

/**
 * «Visitas a la página» en el Resumen: lo que mide Vercel Web Analytics en las
 * páginas públicas (sin /admin, /cuenta ni /asesor). Visitantes, páginas vistas,
 * visitas por día, páginas más vistas, de dónde llegan, dispositivo y país.
 * `mostrarAyuda`: solo el admin ve cómo prenderlo si falta algo.
 */
export function VisitasSitio({ resultado, mostrarAyuda }: { resultado: ResultadoVisitas; mostrarAyuda: boolean }) {
  const [dias, setDias] = useState<DiasVisitas>(7);
  const [diaElegido, setDiaElegido] = useState<string | null>(null);

  if (resultado.estado !== "ok") {
    if (!mostrarAyuda) return null;
    if (resultado.estado === "sin_token")
      return (
        <Mensaje>
          <p className="m-0">Falta conectar Vercel para ver aquí las visitas.</p>
          <p className="m-0 text-13 text-admin-texto-3">
            En Vercel: Account Settings → Tokens → crea un token con acceso al equipo de Green Alliance. Luego, en el proyecto → Settings → Environment
            Variables, agrégalo como <code>VERCEL_ANALYTICS_TOKEN</code> (Production) y vuelve a desplegar.
          </p>
        </Mensaje>
      );
    if (resultado.estado === "sin_analytics")
      return (
        <Mensaje>
          <p className="m-0">Web Analytics está apagado en Vercel.</p>
          <p className="m-0 text-13 text-admin-texto-3">En Vercel, abre el proyecto → pestaña Analytics → Enable. Las visitas empiezan a contarse desde ese momento.</p>
        </Mensaje>
      );
    if (resultado.estado === "sin_permiso")
      return (
        <Mensaje>
          <p className="m-0">Vercel no aceptó el token de las visitas.</p>
          <p className="m-0 text-13 text-admin-texto-3">
            Revisa que <code>VERCEL_ANALYTICS_TOKEN</code> no esté vencido y que tenga acceso al equipo de Green Alliance.
          </p>
        </Mensaje>
      );
    return (
      <Mensaje>
        <p className="m-0">No pudimos cargar las visitas en este momento. Vuelve a intentar en unos minutos.</p>
      </Mensaje>
    );
  }

  const p = resultado.periodos[dias];
  const maxDia = Math.max(1, ...p.porDia.map((d) => d.vistas));
  const dia = p.porDia.find((d) => d.dia === diaElegido) ?? null;
  const porVisitante = p.visitantes > 0 ? (p.vistas / p.visitantes).toLocaleString("es-CO", { maximumFractionDigits: 1 }) : "—";
  const totalDispositivos = p.dispositivos.reduce((s, f) => s + (f.visitantes || f.vistas), 0);
  const sinDatos = p.vistas === 0 && p.visitantes === 0;

  return (
    <section aria-labelledby="visitas-sitio" className="flex flex-col gap-4 rounded-20 bg-admin-superficie p-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h2 id="visitas-sitio" className="m-0 flex items-center gap-2.5 font-display text-18 font-semibold">
            <IconoSeccion seccion="plataforma" icono={IconoOjo} />
            Visitas a la página
          </h2>
          <p className="m-0 text-14 text-admin-texto-3">
            {resultado.incluyePrivadas ? "Todas las páginas (incluye admin y cuentas)." : "Solo páginas públicas: sin el admin ni las cuentas."}
          </p>
        </div>
        <div role="group" aria-label="Periodo de las visitas" className="flex gap-1 rounded-full bg-admin-superficie-2 p-1">
          {PERIODOS_VISITAS.map((d) => (
            <button
              key={d}
              type="button"
              aria-pressed={d === dias}
              onClick={() => {
                setDias(d);
                setDiaElegido(null);
              }}
              className={`h-9 rounded-full px-3.5 text-13 font-semibold outline-none transition-colors focus-visible:shadow-[0_0_0_2px_var(--ga-admin-verde)] ${
                d === dias ? "bg-admin-verde text-admin-fondo" : "text-admin-texto-2 hover:bg-admin-superficie hover:text-admin-texto"
              }`}
            >
              {d} días
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="flex min-w-0 flex-col gap-1.5 rounded-16 bg-admin-superficie-2 px-4 py-3.5">
          <span className="text-13 text-admin-texto-3">Visitantes</span>
          <span className="font-display text-26 font-semibold leading-none tracking-cifra text-admin-texto">{conteo(p.visitantes)}</span>
          <span className="text-13 text-admin-texto-3">Personas distintas (aprox.)</span>
        </div>
        <div className="flex min-w-0 flex-col gap-1.5 rounded-16 bg-admin-superficie-2 px-4 py-3.5">
          <span className="text-13 text-admin-texto-3">Páginas vistas</span>
          <span className="font-display text-26 font-semibold leading-none tracking-cifra text-admin-texto">{conteo(p.vistas)}</span>
          <span className="text-13 text-admin-texto-3">{porVisitante} por visitante</span>
        </div>
        <div className="flex min-w-0 flex-col gap-1.5 rounded-16 bg-admin-superficie-2 px-4 py-3.5">
          <span className="text-13 text-admin-texto-3">{dia ? diaCorto(dia.dia) : "Promedio por día"}</span>
          <span className="font-display text-26 font-semibold leading-none tracking-cifra text-admin-texto">
            {dia ? conteo(dia.visitantes) : conteo(p.visitantes / p.dias)}
          </span>
          <span className="text-13 text-admin-texto-3">{dia ? `visitantes · ${conteo(dia.vistas)} páginas vistas` : "visitantes · toca un día para verlo"}</span>
        </div>
      </div>

      {sinDatos ? (
        <p className="m-0 rounded-16 bg-admin-superficie-2 px-4 py-3.5 text-14 text-admin-texto-3">
          Todavía no hay visitas registradas en este periodo. Si Analytics se prendió hace poco, las cifras aparecen en unos minutos.
        </p>
      ) : (
        <>
          <div className="flex flex-col gap-2">
            <div className="flex items-end gap-[3px]" style={{ height: ALTO }} role="group" aria-label="Páginas vistas por día">
              {p.porDia.map((d) => {
                const activo = d.dia === diaElegido;
                return (
                  <button
                    key={d.dia}
                    type="button"
                    aria-pressed={activo}
                    aria-label={`${diaCorto(d.dia)}: ${d.visitantes} visitantes, ${d.vistas} páginas vistas`}
                    title={`${diaCorto(d.dia)} · ${conteo(d.vistas)} páginas vistas`}
                    onClick={() => setDiaElegido(activo ? null : d.dia)}
                    className="group flex min-w-0 flex-1 items-end self-stretch rounded-6 outline-none focus-visible:shadow-[0_0_0_2px_var(--ga-admin-verde)]"
                  >
                    <span
                      className={`block w-full rounded-t-6 transition-colors ${activo ? "bg-admin-verde" : "bg-admin-serie-2 opacity-70 group-hover:opacity-100"}`}
                      style={{ height: Math.max(d.vistas > 0 ? 3 : 1, Math.round((d.vistas / maxDia) * ALTO)) }}
                    />
                  </button>
                );
              })}
            </div>
            <div className="flex justify-between text-12 text-admin-texto-3" aria-hidden="true">
              <span>{diaCorto(p.desde)}</span>
              <span>Hoy</span>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
            <Caja titulo="Páginas más vistas">
              <Lista filas={p.paginas} total={0} vacio="Sin datos." />
            </Caja>
            <Caja titulo="De dónde llegan">
              <Lista filas={p.origenes} total={p.visitantes} vacio="Sin datos." />
            </Caja>
            <Caja titulo="Dispositivo">
              <Lista filas={p.dispositivos} total={totalDispositivos} vacio="Sin datos." />
            </Caja>
            <Caja titulo="País">
              <Lista filas={p.paises} total={p.visitantes} vacio="Sin datos." />
            </Caja>
          </div>
        </>
      )}

      <p className="m-0 text-12 text-admin-texto-3">
        Datos de Vercel Web Analytics, sin cookies ni datos personales. Se actualizan cada 15 minutos. Los que bloquean anuncios no se cuentan.
      </p>
    </section>
  );
}
