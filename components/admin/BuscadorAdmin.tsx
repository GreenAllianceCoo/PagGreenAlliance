"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { IconoBuscar } from "@/components/ui/Iconos";
import {
  NOMBRE_GRUPO,
  agrupar,
  filtrarSecciones,
  normalizarResultados,
  seccionesBuscables,
  textoAtajo,
  type ResultadoBusqueda,
} from "@/lib/admin/buscador";

/** Evento con el que otro botón (p. ej. el del encabezado de celular) abre el buscador. */
export const EVENTO_ABRIR_BUSCADOR = "ga-abrir-buscador";

type Estado = "inicio" | "buscando" | "listo" | "error";

/**
 * Buscador Ctrl+K (⌘K en Mac) del panel de administración (función 4 del plan).
 * Busca secciones del menú (en el navegador) y asociados, solicitudes de
 * afiliación, equipo y convenios (en la base, con /admin/buscar).
 *
 * Ventana propia con role="dialog" (no <dialog>: Safari 14 no lo tiene).
 * Teclado: ↑ ↓ para moverse, Enter para abrir, Esc para cerrar.
 */
export function BuscadorAdmin({ rol }: { rol: "admin" | "secretario" }) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [texto, setTexto] = useState("");
  const [remotos, setRemotos] = useState<ResultadoBusqueda[]>([]);
  const [estado, setEstado] = useState<Estado>("inicio");
  const [activo, setActivo] = useState(0);
  const atajo = useAtajo();
  const entrada = useRef<HTMLInputElement>(null);
  const anterior = useRef<HTMLElement | null>(null);
  const idLista = useId();
  const idTitulo = useId();

  const secciones = useMemo(() => seccionesBuscables(rol), [rol]);
  const resultados = useMemo(
    () => [...filtrarSecciones(secciones, texto).slice(0, texto.trim() ? 4 : secciones.length), ...remotos],
    [secciones, texto, remotos],
  );
  // Grupos con el índice de cada opción en la lista completa (para ↑ ↓ y aria-activedescendant).
  const grupos = useMemo(() => {
    const lista = agrupar(resultados);
    const inicios = lista.map((_, k) => lista.slice(0, k).reduce((n, g) => n + g.items.length, 0));
    return lista.map((g, k) => ({ tipo: g.tipo, items: g.items.map((r, j) => ({ r, i: inicios[k] + j })) }));
  }, [resultados]);

  const abrir = useCallback(() => {
    anterior.current = document.activeElement as HTMLElement | null;
    setAbierto(true);
  }, []);
  const cerrar = useCallback(() => {
    setAbierto(false);
    setTexto("");
    setRemotos([]);
    setEstado("inicio");
    setActivo(0);
    // Devuelve el foco a donde estaba (el botón que abrió la ventana).
    window.setTimeout(() => anterior.current?.focus?.(), 0);
  }, []);

  // Atajo global y evento del botón de celular.
  useEffect(() => {
    function alTeclado(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && (e.key === "k" || e.key === "K")) {
        e.preventDefault();
        if (abierto) cerrar();
        else abrir();
      }
    }
    window.addEventListener("keydown", alTeclado);
    window.addEventListener(EVENTO_ABRIR_BUSCADOR, abrir);
    return () => {
      window.removeEventListener("keydown", alTeclado);
      window.removeEventListener(EVENTO_ABRIR_BUSCADOR, abrir);
    };
  }, [abierto, abrir, cerrar]);

  // Al abrir: foco en el campo y sin desplazar la página de fondo.
  useEffect(() => {
    if (!abierto) return;
    const previo = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    entrada.current?.focus();
    return () => {
      document.body.style.overflow = previo;
    };
  }, [abierto]);

  // Búsqueda en la base, 200 ms después de dejar de escribir; cancela la anterior.
  useEffect(() => {
    if (!abierto) return;
    const q = texto.trim();
    if (q.length < 2) return;
    const control = new AbortController();
    const temporizador = window.setTimeout(async () => {
      setEstado("buscando");
      try {
        const r = await fetch(`/admin/buscar?q=${encodeURIComponent(q)}`, {
          signal: control.signal,
          headers: { Accept: "application/json" },
          cache: "no-store",
        });
        if (!r.ok) throw new Error(String(r.status));
        const json = (await r.json()) as { resultados?: unknown };
        setRemotos(normalizarResultados(json.resultados));
        setActivo(0);
        setEstado("listo");
      } catch (e) {
        if ((e as { name?: string }).name === "AbortError") return;
        setRemotos([]);
        setEstado("error");
      }
    }, 200);
    return () => {
      window.clearTimeout(temporizador);
      control.abort();
    };
  }, [texto, abierto]);

  function alEscribir(valor: string) {
    setTexto(valor);
    setActivo(0);
    if (valor.trim().length < 2) {
      setRemotos([]);
      setEstado("inicio");
    }
  }

  function ir(r: ResultadoBusqueda | undefined) {
    if (!r) return;
    cerrar();
    router.push(r.href);
  }

  function alTecladoCampo(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActivo((i) => (resultados.length ? (i + 1) % resultados.length : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActivo((i) => (resultados.length ? (i - 1 + resultados.length) % resultados.length : 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      ir(resultados[activo]);
    } else if (e.key === "Escape") {
      e.preventDefault();
      cerrar();
    }
  }

  // Mantiene visible la opción activa al moverse con el teclado.
  useEffect(() => {
    if (!abierto) return;
    document.getElementById(`${idLista}-${activo}`)?.scrollIntoView({ block: "nearest" });
  }, [activo, abierto, idLista]);

  const q = texto.trim();

  return (
    <>
      {abierto ? (
        <div
          className="fixed inset-0 z-[60] flex items-start justify-center bg-black/60 px-4 pt-[8vh] "
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) cerrar();
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={idTitulo}
            onKeyDown={(e) => {
              // Foco atrapado en la ventana: Tab vuelve al campo de búsqueda.
              if (e.key === "Tab") {
                e.preventDefault();
                entrada.current?.focus();
              }
            }}
            className="flex max-h-[80vh] w-full max-w-[560px] flex-col overflow-hidden rounded-20 bg-admin-menu motion-safe:animate-ga-modal text-admin-texto shadow-[0_24px_60px_rgba(0,0,0,.55),inset_0_0_0_1px_var(--ga-admin-borde)]"
          >
            <h2 id={idTitulo} className="sr-only">Buscar en el panel</h2>
            <div className="flex items-center gap-3 border-b border-admin-borde-sutil px-4">
              <span className="text-admin-texto-3"><IconoBuscar tamano={18} /></span>
              <input
                ref={entrada}
                type="text"
                inputMode="search"
                enterKeyHint="go"
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                maxLength={60}
                value={texto}
                onChange={(e) => alEscribir(e.target.value)}
                onKeyDown={alTecladoCampo}
                placeholder="Nombre, cédula, convenio o sección"
                role="combobox"
                aria-expanded={resultados.length > 0}
                aria-controls={idLista}
                aria-autocomplete="list"
                aria-activedescendant={resultados.length ? `${idLista}-${activo}` : undefined}
                className="h-14 min-w-0 flex-1 bg-transparent text-16 text-admin-texto placeholder:text-admin-texto-3 focus:outline-none"
              />
              <button
                type="button"
                onClick={cerrar}
                className="rounded-[6px] bg-admin-superficie-2 px-2 py-1 text-12 font-semibold text-admin-texto-3 hover:text-admin-texto"
              >
                Esc<span className="sr-only"> (cerrar)</span>
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto p-2" aria-live="polite">
              <ul id={idLista} role="listbox" aria-label="Resultados" className="m-0 list-none p-0">
                {grupos.map((g) => (
                  <li key={g.tipo} role="presentation" className="pb-1">
                    <div role="presentation" className="px-3 pb-1 pt-2 text-12 font-semibold uppercase tracking-wide text-admin-texto-3">
                      {NOMBRE_GRUPO[g.tipo]}
                    </div>
                    <ul role="group" aria-label={NOMBRE_GRUPO[g.tipo]} className="m-0 list-none p-0">
                      {g.items.map(({ r, i }) => {
                        const sel = i === activo;
                        return (
                          <li
                            key={`${r.tipo}-${r.id}`}
                            id={`${idLista}-${i}`}
                            role="option"
                            aria-selected={sel}
                            onMouseMove={() => setActivo(i)}
                            onClick={() => ir(r)}
                            className={
                              "flex cursor-pointer flex-col gap-0.5 rounded-12 px-3 py-2.5 " +
                              (sel ? "bg-admin-superficie-2" : "")
                            }
                          >
                            <span className="truncate text-15 font-semibold">{r.titulo}</span>
                            {r.detalle ? <span className="truncate text-13 text-admin-texto-3">{r.detalle}</span> : null}
                          </li>
                        );
                      })}
                    </ul>
                  </li>
                ))}
              </ul>

              {q.length >= 2 && estado === "buscando" && remotos.length === 0 ? (
                <p className="m-0 px-3 py-3 text-14 text-admin-texto-3">Buscando…</p>
              ) : null}
              {estado === "error" ? (
                <p role="alert" className="m-0 px-3 py-3 text-14 text-admin-rojo-2">No pudimos buscar. Intenta de nuevo.</p>
              ) : null}
              {estado === "listo" && resultados.length === 0 ? (
                <p className="m-0 px-3 py-3 text-14 text-admin-texto-3">Sin resultados para «{q}».</p>
              ) : null}
              {q.length === 1 ? (
                <p className="m-0 px-3 py-2 text-13 text-admin-texto-3">Escribe al menos 2 letras para buscar personas.</p>
              ) : null}
            </div>

            <div className="hidden items-center gap-4 border-t border-admin-borde-sutil px-4 py-2.5 text-12 text-admin-texto-3 sm:flex">
              <span><kbd className="font-sans">↑</kbd> <kbd className="font-sans">↓</kbd> moverse</span>
              <span><kbd className="font-sans">Enter</kbd> abrir</span>
              <span><kbd className="font-sans">Esc</kbd> cerrar</span>
              <span className="ml-auto">{atajo} desde cualquier página</span>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}

const sinSuscripcion = () => () => {};
/** «Ctrl K» o «⌘ K» según el sistema («Ctrl K» en el servidor, para no descuadrar la hidratación). */
function useAtajo(): string {
  return useSyncExternalStore(
    sinSuscripcion,
    () => textoAtajo(navigator.platform || navigator.userAgent),
    () => "Ctrl K",
  );
}

function abrirBuscador() {
  window.dispatchEvent(new Event(EVENTO_ABRIR_BUSCADOR));
}

/** Botón «Buscar…» del menú lateral de escritorio. */
export function BotonBuscarMenu() {
  const atajo = useAtajo();
  return (
    <button
      type="button"
      onClick={abrirBuscador}
      className="flex h-10 w-full items-center gap-2 rounded-12 bg-admin-superficie px-3 text-14 text-admin-texto-3 shadow-[inset_0_0_0_1px_var(--ga-admin-borde-sutil)] hover:text-admin-texto"
    >
      <IconoBuscar tamano={16} />
      <span className="flex-1 text-left">Buscar…</span>
      <kbd className="rounded-[6px] bg-admin-superficie-2 px-1.5 py-0.5 font-sans text-12 text-admin-texto-3">{atajo}</kbd>
    </button>
  );
}

/** Botón redondo de lupa para el encabezado de celular: abre el mismo buscador. */
export function BotonBuscarCelular() {
  return (
    <button
      type="button"
      onClick={abrirBuscador}
      className="flex h-11 w-11 items-center justify-center rounded-full bg-admin-superficie text-admin-texto"
    >
      <IconoBuscar tamano={18} />
      <span className="sr-only">Buscar</span>
    </button>
  );
}
