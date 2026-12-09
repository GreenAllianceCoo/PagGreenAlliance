"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

/** Evento de Chrome/Android/Edge para ofrecer «Instalar app» (no está en los tipos de TS). */
type EventoInstalar = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

const CLAVE_GUARDADO = "ga-carne-guardado";

function suscribirConexion(aviso: () => void) {
  window.addEventListener("online", aviso);
  window.addEventListener("offline", aviso);
  return () => {
    window.removeEventListener("online", aviso);
    window.removeEventListener("offline", aviso);
  };
}
const sinSuscripcion = () => () => {};

function esApp(): boolean {
  return (
    window.matchMedia?.("(display-mode: standalone)").matches === true ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

/** iPhone o iPad con Safari, fuera de la app instalada: ahí se instala con «Compartir → Agregar a inicio». */
function esIosSafari(): boolean {
  const ua = navigator.userAgent;
  const ios = /iphone|ipad|ipod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  return ios && /safari/i.test(ua) && !/crios|fxios|edgios/i.test(ua);
}

function fechaGuardado(ms: number): string {
  return new Date(ms).toLocaleDateString("es-CO", { day: "numeric", month: "long", hour: "numeric", minute: "2-digit" });
}

/**
 * Carné instalable y sin internet (función 5 del plan aprobado):
 * - registra el service worker (public/sw.js) y le pide guardar el carné;
 * - sin internet, avisa que es la copia guardada y de cuándo es;
 * - ofrece «Instalar» donde el navegador lo permite (Android/Chrome/Edge) o
 *   explica cómo agregarlo al inicio en iPhone. En Safari viejo de Mac no
 *   muestra nada (no se puede instalar) y el carné sigue igual.
 */
export function CarneSinInternet() {
  const enLinea = useSyncExternalStore(suscribirConexion, () => navigator.onLine, () => true);
  const instalada = useSyncExternalStore(sinSuscripcion, esApp, () => false);
  const ios = useSyncExternalStore(sinSuscripcion, esIosSafari, () => false);
  const guardado = useSyncExternalStore(
    sinSuscripcion,
    () => Number(window.localStorage?.getItem(CLAVE_GUARDADO) || 0),
    () => 0,
  );
  const [ofertaInstalar, setOfertaInstalar] = useState<EventoInstalar | null>(null);
  const [verPasosIos, setVerPasosIos] = useState(false);

  useEffect(() => {
    if (!("serviceWorker" in navigator) || !window.isSecureContext) return;
    let cancelado = false;
    navigator.serviceWorker
      .register("/sw.js", { scope: "/" })
      .then(() => navigator.serviceWorker.ready)
      .then((reg) => {
        if (cancelado || !navigator.onLine) return;
        reg.active?.postMessage({ tipo: "guardar-carne" });
        try {
          window.localStorage.setItem(CLAVE_GUARDADO, String(Date.now()));
        } catch {
          // Navegación privada sin almacenamiento: el carné igual funciona en línea.
        }
      })
      .catch(() => {
        // Sin service worker el carné funciona igual, solo que no sin internet.
      });

    function alOfrecer(e: Event) {
      e.preventDefault();
      setOfertaInstalar(e as EventoInstalar);
    }
    function alInstalar() {
      setOfertaInstalar(null);
    }
    window.addEventListener("beforeinstallprompt", alOfrecer);
    window.addEventListener("appinstalled", alInstalar);
    return () => {
      cancelado = true;
      window.removeEventListener("beforeinstallprompt", alOfrecer);
      window.removeEventListener("appinstalled", alInstalar);
    };
  }, []);

  async function instalar() {
    if (!ofertaInstalar) return;
    await ofertaInstalar.prompt();
    await ofertaInstalar.userChoice.catch(() => null);
    setOfertaInstalar(null);
  }

  return (
    <>
      {!enLinea ? (
        <p role="status" className="m-0 rounded-16 bg-ga-superficie px-4 py-3 text-14 leading-150 text-ga-texto-2 shadow-[inset_0_0_0_1px_var(--ga-borde,rgba(0,0,0,.08))]">
          <strong className="text-ga-navy-tinta">Sin internet.</strong> Te mostramos el carné guardado en este teléfono
          {guardado ? ` (${fechaGuardado(guardado)})` : ""}. Cuando vuelvas a tener conexión se actualiza solo.
        </p>
      ) : null}

      {enLinea && !instalada && (ofertaInstalar || ios) ? (
        <section aria-labelledby="titulo-instalar" className="flex flex-col gap-3 rounded-28 bg-ga-superficie p-5">
          <h2 id="titulo-instalar" className="m-0 font-display text-18 font-semibold text-ga-navy-tinta">
            Ten tu carné a la mano, también sin internet
          </h2>
          <p className="m-0 text-14 leading-150 text-ga-texto-2">
            Instálalo en tu teléfono y ábrelo desde la pantalla de inicio, como una app.
          </p>
          {ofertaInstalar ? (
            <button
              type="button"
              onClick={instalar}
              className="flex h-12 items-center justify-center self-start rounded-full bg-ga-verde px-7 text-15 font-semibold text-white hover:bg-ga-verde-oscuro focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ga-verde"
            >
              Instalar carné
            </button>
          ) : (
            <>
              <button
                type="button"
                aria-expanded={verPasosIos}
                onClick={() => setVerPasosIos((v) => !v)}
                className="self-start text-15 font-semibold text-ga-verde-tinta underline-offset-2 hover:underline"
              >
                {verPasosIos ? "Ocultar pasos" : "¿Cómo lo instalo en mi iPhone?"}
              </button>
              {verPasosIos ? (
                <ol className="m-0 flex flex-col gap-1.5 pl-5 text-14 leading-150 text-ga-texto-2">
                  <li>Toca el botón <strong>Compartir</strong> (el cuadrado con la flecha hacia arriba).</li>
                  <li>Elige <strong>Agregar a inicio</strong>.</li>
                  <li>Toca <strong>Agregar</strong>. Quedará con el escudo de Green Alliance.</li>
                </ol>
              ) : null}
            </>
          )}
        </section>
      ) : null}
    </>
  );
}
