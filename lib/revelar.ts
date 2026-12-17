import type { CSSProperties } from "react";

/**
 * Reserva la entrada antes de la primera pintura. Si el cliente no llega
 * a iniciar el observador, se vuelve a mostrar todo el contenido.
 */
export const SCRIPT_REVELAR = `(function(){
var d=document.documentElement;
if(!window.IntersectionObserver||!window.MutationObserver)return;
if(window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches)return;
d.setAttribute("data-ga-revelar","");
setTimeout(function(){
  if(!d.hasAttribute("data-ga-observando"))d.removeAttribute("data-ga-revelar");
},4000);
})();`;

/** Escalona la entrada de las tarjetas de una grilla: 0, 90, 180 ms… (tope 450 ms). */
export function retraso(indice: number, paso = 90): CSSProperties {
  return { ["--ga-retraso" as string]: `${Math.min(indice * paso, 450)}ms` } as CSSProperties;
}
