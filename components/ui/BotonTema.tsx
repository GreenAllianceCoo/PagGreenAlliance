"use client";

import { useSyncExternalStore } from "react";
import { IconoLuna, IconoSol } from "@/components/ui/Iconos";
import { cambiarTema, temaActual, type Tema } from "@/lib/tema";
import { cx } from "./cx";

function suscribirTema(avisar: () => void) {
  const observador = new MutationObserver(avisar);
  observador.observe(document.documentElement, { attributes: true, attributeFilter: ["data-tema"] });
  return () => observador.disconnect();
}

/**
 * Botón sol/luna del encabezado (dic-2026, pedido de Sebas): cambia entre
 * modo claro y oscuro y lo recuerda en este navegador (lib/tema.ts).
 *
 * Los dos íconos siempre están en el HTML y el CSS muestra el que toca según
 * `data-tema` de <html> (app/globals.css, `.ga-icono-tema-*`): así el botón
 * se ve bien desde el primer pintado, sin esperar a React. En modo claro se ve
 * la luna («pasar a oscuro»); en oscuro, el sol.
 */
export function BotonTema({ className, variante = "redondo" }: { className?: string; variante?: "redondo" | "fila" }) {
  // null en el servidor (no sabe qué tema eligió la persona); en el navegador,
  // el `data-tema` de <html>, que también cambia por fuera del botón
  // (preferencia del sistema, otra pestaña).
  const tema = useSyncExternalStore<Tema | null>(suscribirTema, temaActual, () => null);

  const oscuro = tema === "oscuro";

  const alternar = () => cambiarTema(temaActual() === "oscuro" ? "claro" : "oscuro");

  // Fila del menú ☰ en celular (pedido de Sebas: en el encabezado del celular
  // se ven Ingresar y Afíliate, y el sol/luna pasa al menú).
  if (variante === "fila") {
    return (
      <button
        type="button"
        onClick={alternar}
        aria-label="Modo oscuro"
        aria-pressed={tema === null ? undefined : oscuro}
        className={cx(
          "flex w-full items-center justify-between gap-3 rounded-14 px-4 py-2.5 text-left text-16 font-semibold text-ga-navy hover:bg-ga-fondo-suave hover:text-ga-verde focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ga-verde",
          className,
        )}
      >
        {/* El texto dice a qué modo se pasa; el CSS muestra el que toca desde el primer pintado. */}
        <span aria-hidden="true" className="ga-solo-claro">Modo oscuro</span>
        <span aria-hidden="true" className="ga-solo-oscuro">Modo claro</span>
        <span aria-hidden="true" className="relative inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-ga-linea">
          <IconoLuna tamano={20} className="ga-icono-tema ga-icono-tema-luna" />
          <IconoSol tamano={21} className="ga-icono-tema ga-icono-tema-sol" />
        </span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={alternar}
      aria-label="Modo oscuro"
      aria-pressed={tema === null ? undefined : oscuro}
      title={tema === null ? "Cambiar entre modo claro y oscuro" : oscuro ? "Pasar a modo claro" : "Pasar a modo oscuro"}
      className={cx(
        "relative inline-flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-ga-linea bg-ga-superficie text-ga-navy hover:bg-ga-fondo-suave focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ga-verde active:scale-[.94] lg:h-11 lg:w-11",
        className,
      )}
    >
      <IconoLuna tamano={20} className="ga-icono-tema ga-icono-tema-luna" />
      <IconoSol tamano={21} className="ga-icono-tema ga-icono-tema-sol" />
    </button>
  );
}
