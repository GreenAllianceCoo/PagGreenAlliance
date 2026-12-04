/**
 * Modo oscuro (dic-2026). Script sin React que va en el <head> de
 * app/layout.tsx, antes de pintar, para que la página nunca «parpadee» en
 * blanco cuando la persona usa el modo oscuro.
 *
 * - Lo que la persona eligió con el botón sol/luna (localStorage `ga-tema`:
 *   "claro" | "oscuro") gana; si nunca eligió, se sigue la preferencia del
 *   sistema (`prefers-color-scheme`) y se actualiza si la cambia.
 * - Pone `data-tema="claro" | "oscuro"` en <html> (app/globals.css).
 * - Safari 12: `matchMedia().addListener` (no tiene addEventListener ahí) y
 *   localStorage dentro de try/catch (modo privado de Safari viejo).
 * - Si otra pestaña cambia el tema, esta también cambia (evento `storage`).
 */
export const CLAVE_TEMA = "ga-tema";

export type Tema = "claro" | "oscuro";

export const SCRIPT_TEMA = `(function(){try{
var d=document.documentElement,w=window,k="${CLAVE_TEMA}";
function leer(){try{var v=w.localStorage.getItem(k);return v==="claro"||v==="oscuro"?v:null;}catch(e){return null;}}
var m=w.matchMedia?w.matchMedia("(prefers-color-scheme: dark)"):null;
function sistema(){return m&&m.matches?"oscuro":"claro";}
function poner(t){d.setAttribute("data-tema",t);}
poner(leer()||sistema());
if(m){var f=function(){if(!leer())poner(sistema());};if(m.addEventListener){m.addEventListener("change",f);}else if(m.addListener){m.addListener(f);}}
w.addEventListener("storage",function(e){if(e.key===k){poner(leer()||sistema());}});
}catch(err){}})();`;

/** Tema que se ve ahora (lo puso SCRIPT_TEMA o el botón). */
export function temaActual(): Tema {
  return document.documentElement.getAttribute("data-tema") === "oscuro" ? "oscuro" : "claro";
}

/** Cambia el tema, lo recuerda y anima el cambio de colores (sin mover nada). */
export function cambiarTema(tema: Tema) {
  const raiz = document.documentElement;
  raiz.setAttribute("data-ga-cambiando-tema", "");
  raiz.setAttribute("data-tema", tema);
  try {
    window.localStorage.setItem(CLAVE_TEMA, tema);
  } catch {
    // Safari viejo en modo privado: el tema se aplica igual, solo no se recuerda.
  }
  window.setTimeout(() => raiz.removeAttribute("data-ga-cambiando-tema"), 400);
}
