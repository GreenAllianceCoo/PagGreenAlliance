"use client";

import { useEffect, useState } from "react";
import { IconoLuna, IconoSol } from "@/components/ui/Iconos";
import { cambiarTema, temaActual, type Tema } from "@/lib/tema";
import { cx } from "./cx";

/**
 * Botón sol/luna del encabezado (dic-2026, pedido de Sebas): cambia entre
 * modo claro y oscuro y lo recuerda en este navegador (lib/tema.ts).
 *
 * Los dos íconos siempre están en el HTML y el CSS muestra el que toca según
 * `data-tema` de <html> (app/globals.css, `.ga-icono-tema-*`): así el botón
 * se ve bien desde el primer pintado, sin esperar a React. En modo claro se ve
 * la luna («pasar a oscuro»); en oscuro, el sol.
 */
export function BotonTema({ className }: { className?: string }) {
  // null hasta montar: el servidor no sabe qué tema eligió la persona.
  const [tema, setTema] = useState<Tema | null>(null);

  useEffect(() => {
    setTema(temaActual());
    // Si el tema cambia por fuera (preferencia del sistema, otra pestaña), el
    // estado del botón lo sigue.
    const observador = new MutationObserver(() => setTema(temaActual()));
    observador.observe(document.documentElement, { attributes: true, attributeFilter: ["data-tema"] });
    return () => observador.disconnect();
  }, []);

  const oscuro = tema === "oscuro";

  return (
    <button
      type="button"
      onClick={() => cambiarTema(temaActual() === "oscuro" ? "claro" : "oscuro")}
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
