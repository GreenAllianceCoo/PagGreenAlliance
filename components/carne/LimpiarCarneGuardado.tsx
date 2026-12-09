"use client";

import { useEffect } from "react";

/**
 * Se monta en /ingresar (adonde lleva «Salir» y cualquier sesión vencida): borra
 * la copia del carné que guarda el service worker en este teléfono, para que
 * quien use el aparato después no la vea sin internet.
 */
export function LimpiarCarneGuardado() {
  useEffect(() => {
    try {
      window.localStorage?.removeItem("ga-carne-guardado");
    } catch {
      // Sin almacenamiento local: no hay nada que borrar.
    }
    if (typeof caches !== "undefined") {
      caches
        .keys()
        .then((nombres) => Promise.all(nombres.filter((n) => n.indexOf("ga-carne-") === 0).map((n) => caches.delete(n))))
        .catch(() => {});
    }
    navigator.serviceWorker?.controller?.postMessage({ tipo: "borrar-carne" });
  }, []);
  return null;
}
