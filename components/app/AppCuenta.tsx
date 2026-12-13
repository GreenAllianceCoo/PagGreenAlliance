"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";

const CARNE = "/cuenta/carne";
/** El carné se vuelve a guardar en segundo plano si su copia tiene más de esto. */
const REFRESCO_CARNE_MS = 6 * 60 * 60 * 1000;

function suscribirConexion(aviso: () => void) {
  window.addEventListener("online", aviso);
  window.addEventListener("offline", aviso);
  return () => {
    window.removeEventListener("online", aviso);
    window.removeEventListener("offline", aviso);
  };
}

function fechaGuardado(ms: number): string {
  return new Date(ms).toLocaleDateString("es-CO", { day: "numeric", month: "long", hour: "numeric", minute: "2-digit" });
}

function pedirGuardar(reg: ServiceWorkerRegistration, ruta: string) {
  if (!navigator.onLine) return;
  reg.active?.postMessage({ tipo: "guardar-pagina", ruta });
}

/**
 * ¿Hay una copia reciente del carné? Se mira la copia misma (no una marca
 * aparte): si en este teléfono entró otra persona, el service worker borró las
 * copias de la anterior y el carné de quien entró se guarda de nuevo.
 */
function carneReciente(): Promise<boolean> {
  if (typeof caches === "undefined") return Promise.resolve(false);
  return caches
    .match(CARNE)
    .then((r) => Date.now() - Number(r?.headers.get("x-ga-guardado") || 0) < REFRESCO_CARNE_MS)
    .catch(() => false);
}

/**
 * Común a /cuenta (se monta en app/cuenta/layout.tsx): la cuenta del asociado como app.
 * - Registra el service worker (public/sw.js).
 * - Le pide guardar cada pantalla que se abre con un enlace interno (las que se
 *   abren de cero ya las guarda él solo) y el carné en segundo plano, para que
 *   el carné esté sin internet aunque no se haya abierto hoy.
 * - Sin internet, muestra una franja arriba: es la copia guardada, de cuándo es,
 *   y que para enviar o cambiar algo hace falta conexión.
 * En navegadores sin service worker (Safari viejo de Mac) no hace nada y la cuenta sigue igual.
 */
export function AppCuenta() {
  const ruta = usePathname() ?? "/cuenta";
  const enLinea = useSyncExternalStore(suscribirConexion, () => navigator.onLine, () => true);
  const [registro, setRegistro] = useState<ServiceWorkerRegistration | null>(null);
  const [guardadoEl, setGuardadoEl] = useState<number | null>(null);
  const primera = useRef(true);

  useEffect(() => {
    if (!("serviceWorker" in navigator) || !window.isSecureContext) return;
    // Si ya había service worker al cargar, él guardó esta pantalla al pedirla.
    const yaControlaba = !!navigator.serviceWorker.controller;
    // Sin bandera de «cancelado»: Next/React pueden desmontar y volver a montar
    // este efecto al hidratar, y pedir guardar dos veces no hace daño (el
    // service worker solo guarda lo de quien tiene la sesión).
    navigator.serviceWorker
      .register("/sw.js", { scope: "/" })
      .then(() => navigator.serviceWorker.ready)
      .then((reg) => {
        setRegistro(reg);
        const actual = window.location.pathname;
        if (!yaControlaba) pedirGuardar(reg, actual);
        if (actual === CARNE) return;
        // Después de la pantalla actual, para que el cambio de persona (si lo hubo) ya se haya hecho.
        window.setTimeout(() => {
          carneReciente().then((reciente) => {
            if (!reciente) pedirGuardar(reg, CARNE);
          });
        }, 1500);
      })
      .catch(() => {
        // Sin service worker la cuenta funciona igual, solo que no sin internet.
      });
  }, []);

  // Pantallas abiertas con un enlace interno (Next no las pide como página completa).
  useEffect(() => {
    if (primera.current) {
      primera.current = false;
      return;
    }
    if (registro) pedirGuardar(registro, ruta);
  }, [ruta, registro]);

  // Sin internet: de cuándo es la copia que se está viendo.
  useEffect(() => {
    if (enLinea || typeof caches === "undefined") return;
    let cancelado = false;
    const k = ruta.length > 1 && ruta.endsWith("/") ? ruta.slice(0, -1) : ruta;
    caches
      .match(k)
      .then((r) => {
        if (!cancelado) setGuardadoEl(Number(r?.headers.get("x-ga-guardado") || 0) || null);
      })
      .catch(() => {});
    return () => {
      cancelado = true;
    };
  }, [enLinea, ruta]);

  if (enLinea) return null;
  return (
    <p
      role="status"
      className="sticky top-0 z-50 m-0 bg-ga-navy px-5 py-2.5 text-center text-14 leading-150 text-white"
    >
      <strong>Sin internet.</strong> Estás viendo lo guardado en este teléfono
      {guardadoEl ? ` (${fechaGuardado(guardadoEl)})` : ""}. Para enviar o cambiar algo necesitas conexión.
    </p>
  );
}
