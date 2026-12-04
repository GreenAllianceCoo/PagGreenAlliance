import type { CSSProperties } from "react";

/**
 * Aparecer al hacer scroll (dic-2026). Script sin React que va en el <head>
 * de app/layout.tsx: si algo falla al hidratar, igual hace su trabajo, y si
 * el script mismo falla, quita la marca de <html> y todo queda visible.
 *
 * - Solo se activa con IntersectionObserver (Safari 12.1+) y sin
 *   prefers-reduced-motion.
 * - Marca cada bloque visto con `data-ga-visto` (un atributo que React no
 *   maneja, así un re-render no lo borra).
 * - Un MutationObserver encuentra los bloques de las páginas que llegan por
 *   navegación del lado del cliente.
 * - Respaldo: a los 4 s muestra todo lo que siga oculto arriba del punto de
 *   lectura, por si el observador no avisó (pestaña en segundo plano, etc.).
 */
export const SCRIPT_REVELAR = `(function(){try{
var d=document.documentElement,w=window;
if(!("IntersectionObserver" in w))return;
if(w.matchMedia&&w.matchMedia("(prefers-reduced-motion: reduce)").matches)return;
d.setAttribute("data-ga-revelar","");
var io=new IntersectionObserver(function(es){for(var i=0;i<es.length;i++){var e=es[i];if(e.isIntersecting||e.intersectionRatio>0){e.target.setAttribute("data-ga-visto","");io.unobserve(e.target);}}},{rootMargin:"0px 0px -8% 0px",threshold:0});
var pend=false;
function scan(){pend=false;var els=document.querySelectorAll("[data-revelar]:not([data-ga-obs])");for(var i=0;i<els.length;i++){els[i].setAttribute("data-ga-obs","");io.observe(els[i]);}}
function pedir(){if(!pend){pend=true;(w.requestAnimationFrame||setTimeout)(scan);}}
function inicio(){scan();new MutationObserver(pedir).observe(document.body,{childList:true,subtree:true});
setTimeout(function(){var els=document.querySelectorAll("[data-revelar]:not([data-ga-visto])");for(var i=0;i<els.length;i++){if(els[i].getBoundingClientRect().top<w.innerHeight){els[i].setAttribute("data-ga-visto","");}}},4000);}
if(document.readyState==="loading"){document.addEventListener("DOMContentLoaded",inicio);}else{inicio();}
}catch(err){document.documentElement.removeAttribute("data-ga-revelar");}})();`;

/** Escalona la entrada de las tarjetas de una grilla: 0, 90, 180 ms… (tope 450 ms). */
export function retraso(indice: number, paso = 90): CSSProperties {
  return { ["--ga-retraso" as string]: `${Math.min(indice * paso, 450)}ms` } as CSSProperties;
}
