import type { Metadata } from "next";
import Link from "next/link";
import { Fragment } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { listarEquipo } from "@/lib/admin/equipo";
import { cargarRegistroCambios } from "@/lib/admin/registroCambios";
import { NOMBRE_SECCION } from "@/lib/admin/registroCambiosTexto";
import { exigirAdmin } from "@/lib/admin/servidor";
import { esquemaFiltrosRegistro, FILAS_REGISTRO, TABLAS_REGISTRO } from "@/lib/validaciones/registroCambios";

export const metadata: Metadata = { title: "Registro de cambios · Admin · Green Alliance" };

const CLASE_CONTROL =
  "h-12 w-full min-w-0 rounded-12 bg-admin-fondo px-3.5 text-16 text-admin-texto shadow-[inset_0_0_0_1px_var(--ga-admin-borde)] outline-none placeholder:text-admin-texto-3 focus-visible:shadow-[inset_0_0_0_1.5px_var(--ga-admin-verde)] [color-scheme:dark]";
const CLASE_ETIQUETA = "text-13 font-semibold text-admin-texto-3";
const CLASE_BOTON_BORDE =
  "flex h-11 items-center rounded-full px-5 text-14 font-semibold text-admin-texto no-underline shadow-[inset_0_0_0_1px_var(--ga-admin-borde)] hover:bg-white/[.06]";

type Busqueda = { seccion?: string; persona?: string; desde?: string; hasta?: string; pagina?: string };

/**
 * «Registro de cambios» (solo admin, plan aprobado por Sebas el 4-dic): quién cambió
 * qué en la configuración (convenios, topes y tasas, grados, pausa, avisos, referidos,
 * cuentas de convenio), con el valor anterior y el nuevo. Sale de la tabla
 * registro_cambios, que llena el disparador registrar_cambio() (migración 20261204200000).
 * Complementa «Historial del equipo» (acciones sobre personas) y «Cambios» (asociados).
 */
export default async function RegistroCambiosPage({ searchParams }: { searchParams: Promise<Busqueda> }) {
  const { supabase, nombre } = await exigirAdmin();
  const filtros = esquemaFiltrosRegistro.parse(await searchParams);
  const [{ cambios, total, error }, { personas }] = await Promise.all([
    cargarRegistroCambios(supabase, filtros),
    listarEquipo(supabase, { incluirRetirados: true }),
  ]);
  const paginas = Math.max(1, Math.ceil(total / FILAS_REGISTRO));

  const enlace = (pagina: number) => {
    const p = new URLSearchParams();
    if (filtros.seccion) p.set("seccion", filtros.seccion);
    if (filtros.persona) p.set("persona", filtros.persona);
    if (filtros.desde) p.set("desde", filtros.desde);
    if (filtros.hasta) p.set("hasta", filtros.hasta);
    if (pagina > 1) p.set("pagina", String(pagina));
    const texto = p.toString();
    return `/admin/registro${texto ? `?${texto}` : ""}`;
  };
  const hayFiltros = Boolean(filtros.seccion || filtros.persona || filtros.desde || filtros.hasta);

  return (
    <AdminShell nombre={nombre} seccion="historial">
      <nav aria-label="Historiales" className="flex flex-wrap gap-2 text-14">
        <Link href="/admin/historial" className={CLASE_BOTON_BORDE}>
          Historial del equipo
        </Link>
        <span aria-current="page" className="flex h-11 items-center rounded-full bg-admin-superficie-2 px-5 font-semibold text-admin-texto">
          Registro de cambios
        </span>
      </nav>

      <h1 className="m-0 font-display text-30 font-semibold tracking-titular lg:text-34">Registro de cambios</h1>
      <p className="m-0 max-w-[640px] text-14 text-admin-texto-2">
        Quién cambió la configuración y qué había antes: convenios y sus cuentas, topes y tasas de crédito, grados, pausa de la plataforma,
        avisos, programa de referidos, códigos y las descargas de listas. Lo más reciente primero. Las horas son de Colombia.
      </p>

      <form
        role="search"
        aria-label="Filtrar el registro"
        className="grid max-w-[1000px] grid-cols-1 gap-3.5 rounded-20 bg-admin-superficie p-5.5 sm:grid-cols-2 lg:grid-cols-[1.4fr_1.4fr_1fr_1fr_auto] lg:items-end"
      >
        <div className="flex flex-col gap-1.5">
          <label htmlFor="registro-seccion" className={CLASE_ETIQUETA}>
            Sección
          </label>
          <select id="registro-seccion" name="seccion" defaultValue={filtros.seccion ?? ""} className={CLASE_CONTROL}>
            <option value="">Todas</option>
            {TABLAS_REGISTRO.map((t) => (
              <option key={t} value={t}>
                {NOMBRE_SECCION[t]}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="registro-persona" className={CLASE_ETIQUETA}>
            Persona
          </label>
          <select id="registro-persona" name="persona" defaultValue={filtros.persona ?? ""} className={CLASE_CONTROL}>
            <option value="">Todas</option>
            {personas.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nombre} ({p.rol === "admin" ? "administrador" : p.rol})
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="registro-desde" className={CLASE_ETIQUETA}>
            Desde
          </label>
          <input id="registro-desde" name="desde" type="date" defaultValue={filtros.desde ?? ""} className={CLASE_CONTROL} />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="registro-hasta" className={CLASE_ETIQUETA}>
            Hasta
          </label>
          <input id="registro-hasta" name="hasta" type="date" defaultValue={filtros.hasta ?? ""} className={CLASE_CONTROL} />
        </div>
        <div className="flex gap-2.5">
          <button
            type="submit"
            className="flex h-11.5 items-center justify-center rounded-full bg-admin-verde px-6 text-14 font-semibold text-admin-fondo"
          >
            Filtrar
          </button>
          {hayFiltros ? (
            <Link href="/admin/registro" className={CLASE_BOTON_BORDE}>
              Quitar filtros
            </Link>
          ) : null}
        </div>
      </form>

      {error ? (
        <p role="alert" className="m-0 rounded-12 bg-admin-superficie p-4 text-15 text-admin-rojo-2">
          No pudimos cargar el registro. Intenta de nuevo.
        </p>
      ) : cambios.length === 0 ? (
        <p className="m-0 rounded-12 bg-admin-superficie p-4 text-15 text-admin-texto-3">
          {hayFiltros ? "No hay cambios con esos filtros." : "Todavía no hay cambios registrados."}
        </p>
      ) : (
        <section aria-label="Cambios de configuración" className="overflow-hidden rounded-20 bg-admin-superficie">
          <ol className="m-0 flex list-none flex-col p-0" data-testid="registro-cambios">
            {cambios.map((c) => (
              <li key={c.id} className="flex flex-col gap-2 border-b border-admin-borde-sutil px-4.5 py-3.5 last:border-0">
                <span className="text-15 font-semibold text-admin-texto">
                  <span className="text-admin-verde-2">{c.actorNombre}</span> · {c.descripcion}
                </span>
                {c.campos.length ? (
                  <dl className="m-0 grid grid-cols-1 gap-x-4 gap-y-1 text-14 sm:grid-cols-[minmax(140px,auto)_1fr]">
                    {c.campos.map((campo) => (
                      <Fragment key={campo.campo}>
                        <dt className="text-admin-texto-3">{campo.campo}</dt>
                        <dd className="m-0 break-words text-admin-texto-2">
                          {campo.antes !== null && campo.despues !== null ? (
                            <>
                              <span className="line-through decoration-admin-texto-3">{campo.antes}</span>
                              <span aria-hidden="true"> → </span>
                              <span className="sr-only"> pasó a </span>
                              <span className="text-admin-texto">{campo.despues}</span>
                            </>
                          ) : (
                            <span className={campo.despues === null ? "line-through decoration-admin-texto-3" : "text-admin-texto"}>
                              {campo.despues ?? campo.antes}
                            </span>
                          )}
                        </dd>
                      </Fragment>
                    ))}
                  </dl>
                ) : null}
                <span className="text-13 text-admin-texto-3">
                  {c.seccion} · {c.actorRol} · {c.cuando}
                </span>
              </li>
            ))}
          </ol>
        </section>
      )}

      {total > FILAS_REGISTRO ? (
        <nav aria-label="Páginas del registro" className="flex items-center gap-3 text-14">
          {filtros.pagina > 1 ? (
            <Link href={enlace(filtros.pagina - 1)} className={CLASE_BOTON_BORDE}>
              Anterior
            </Link>
          ) : null}
          <span className="text-admin-texto-2">
            Página {filtros.pagina} de {paginas} · {total} cambios
          </span>
          {filtros.pagina < paginas ? (
            <Link href={enlace(filtros.pagina + 1)} className={CLASE_BOTON_BORDE}>
              Siguiente
            </Link>
          ) : null}
        </nav>
      ) : null}
    </AdminShell>
  );
}
