"use client";

import { useEffect } from "react";

/** Espera a la hidratación antes de marcar los bloques que ya están en pantalla. */
export function RevelarAlDesplazar() {
  useEffect(() => {
    const raiz = document.documentElement;
    if (!raiz.hasAttribute("data-ga-revelar")) return;

    const entrada = new IntersectionObserver((eventos) => {
      for (const evento of eventos) {
        if (!evento.isIntersecting && !evento.intersectionRatio) continue;
        evento.target.setAttribute("data-ga-visto", "");
        entrada.unobserve(evento.target);
      }
    }, { rootMargin: "0px 0px -8% 0px" });

    const observados = new WeakSet<Element>();
    let cuadro = 0;
    function registrar() {
      cuadro = 0;
      for (const bloque of document.querySelectorAll("[data-revelar]:not([data-ga-visto])")) {
        if (observados.has(bloque)) continue;
        observados.add(bloque);
        entrada.observe(bloque);
      }
    }

    const cambios = new MutationObserver(() => {
      if (!cuadro) cuadro = requestAnimationFrame(registrar);
    });
    cambios.observe(document.body, { childList: true, subtree: true });
    registrar();
    raiz.setAttribute("data-ga-observando", "");
    return () => {
      entrada.disconnect();
      cambios.disconnect();
      cancelAnimationFrame(cuadro);
      raiz.removeAttribute("data-ga-observando");
    };
  }, []);

  return null;
}
