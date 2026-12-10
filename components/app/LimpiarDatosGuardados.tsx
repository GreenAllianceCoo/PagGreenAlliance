"use client";

import { useEffect } from "react";

/**
 * Se monta en /ingresar (adonde lleva «Salir» y cualquier sesión vencida): borra
 * las copias de la cuenta y del carné que guarda el service worker en este
 * teléfono (public/sw.js), para que quien use el aparato después no las vea sin internet.
 */
export function LimpiarDatosGuardados() {
  useEffect(() => {
    try {
      window.localStorage?.removeItem("ga-carne-guardado");
    } catch {
      // Sin almacenamiento local: no hay nada que borrar.
    }
    if (typeof caches !== "undefined") {
      caches
        .keys()
        .then((nombres) =>
          Promise.all(
            nombres
              .filter((n) => n.indexOf("ga-cuenta-") === 0 || n.indexOf("ga-carne-") === 0)
              .map((n) => caches.delete(n)),
          ),
        )
        .catch(() => {});
    }
    navigator.serviceWorker?.controller?.postMessage({ tipo: "borrar-cuenta" });
  }, []);
  return null;
}
