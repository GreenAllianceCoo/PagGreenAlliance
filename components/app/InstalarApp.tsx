"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

/** Evento de Chrome/Android/Edge para ofrecer «Instalar app» (no está en los tipos de TS). */
type EventoInstalar = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

const CLAVE_OCULTO = "ga-instalar-oculto";
const OCULTO_DIAS = 30;

const sinSuscripcion = () => () => {};

function suscribirConexion(aviso: () => void) {
  window.addEventListener("online", aviso);
  window.addEventListener("offline", aviso);
  return () => {
    window.removeEventListener("online", aviso);
    window.removeEventListener("offline", aviso);
  };
}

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

function ocultoReciente(): boolean {
  try {
    return Date.now() - Number(window.localStorage.getItem(CLAVE_OCULTO) || 0) < OCULTO_DIAS * 24 * 60 * 60 * 1000;
  } catch {
    return false;
  }
}

/**
 * Tarjeta «Instala la app de Green Alliance» (en /cuenta y en el carné):
 * - Android/Chrome/Edge: botón «Instalar app» (el aviso del propio navegador).
 * - iPhone/iPad con Safari: los pasos de «Compartir → Agregar a inicio».
 * - Ya instalada, en navegadores que no permiten instalar (Safari de Mac) o si
 *   el asociado tocó «Ahora no» hace menos de 30 días, o sin internet: no muestra nada.
 * El service worker lo registra AppCuenta (app/cuenta/layout.tsx).
 */
export function InstalarApp({ titulo = "Instala la app de Green Alliance" }: { titulo?: string }) {
  const enLinea = useSyncExternalStore(suscribirConexion, () => navigator.onLine, () => true);
  const instalada = useSyncExternalStore(sinSuscripcion, esApp, () => false);
  const ios = useSyncExternalStore(sinSuscripcion, esIosSafari, () => false);
  const ocultoAntes = useSyncExternalStore(sinSuscripcion, ocultoReciente, () => true);
  const [oculto, setOculto] = useState(false);
  const [ofertaInstalar, setOfertaInstalar] = useState<EventoInstalar | null>(null);
  const [verPasosIos, setVerPasosIos] = useState(false);

  useEffect(() => {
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

  function ahoraNo() {
    try {
      window.localStorage.setItem(CLAVE_OCULTO, String(Date.now()));
    } catch {
      // Sin almacenamiento: se oculta solo por esta visita.
    }
    setOculto(true);
  }

  if (!enLinea || instalada || oculto || ocultoAntes || !(ofertaInstalar || ios)) return null;

  return (
    <section aria-labelledby="titulo-instalar" className="flex flex-col gap-3 rounded-28 bg-ga-superficie p-5">
      <div className="flex items-start gap-3.5">
        {/* eslint-disable-next-line @next/next/no-img-element -- ícono fijo de la app, ya guardado para sin internet */}
        <img src="/pwa/icono-blanco-192.png" alt="" width={48} height={48} className="h-12 w-12 shrink-0 rounded-[12px]" />
        <div className="flex flex-col gap-1">
          <h2 id="titulo-instalar" className="m-0 font-display text-18 font-semibold text-ga-navy">
            {titulo}
          </h2>
          <p className="m-0 text-14 leading-150 text-ga-texto-2">
            Ábrela desde la pantalla de inicio de tu teléfono. Tu carné y lo último que consultaste se ven también sin internet.
          </p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        {ofertaInstalar ? (
          <button
            type="button"
            onClick={instalar}
            className="flex h-12 items-center justify-center rounded-full bg-ga-verde px-7 text-15 font-semibold text-white hover:bg-ga-verde-oscuro focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ga-verde"
          >
            Instalar app
          </button>
        ) : (
          <button
            type="button"
            aria-expanded={verPasosIos}
            onClick={() => setVerPasosIos((v) => !v)}
            className="text-15 font-semibold text-ga-verde underline-offset-2 hover:underline"
          >
            {verPasosIos ? "Ocultar pasos" : "¿Cómo la instalo en mi iPhone?"}
          </button>
        )}
        <button type="button" onClick={ahoraNo} className="text-15 font-semibold text-ga-texto-2 underline-offset-2 hover:underline">
          Ahora no
        </button>
      </div>
      {!ofertaInstalar && verPasosIos ? (
        <ol className="m-0 flex flex-col gap-1.5 pl-5 text-14 leading-150 text-ga-texto-2">
          <li>
            Toca el botón <strong>Compartir</strong> (el cuadrado con la flecha hacia arriba).
          </li>
          <li>
            Elige <strong>Agregar a inicio</strong>.
          </li>
          <li>
            Toca <strong>Agregar</strong>. Quedará con el escudo de Green Alliance.
          </li>
        </ol>
      ) : null}
    </section>
  );
}
