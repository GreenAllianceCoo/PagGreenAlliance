"use client";

import { useEffect, useRef, useState } from "react";
import { IconoCheck } from "@/components/ui/Iconos";

/** Nombre del evento del navegador que pide mostrar el aviso. */
const EVENTO = "ga-aviso-guardado";

/**
 * P8 · Pide el aviso flotante «Guardado» cada vez que `mensaje` pasa a tener
 * texto. Úsalo en formularios del admin cuyo éxito solo se veía como texto
 * pequeño. El texto en línea se queda: es el que leen los lectores de
 * pantalla (el aviso flotante va con aria-hidden para no repetirlo).
 */
export function useAvisoGuardado(mensaje: string | null | undefined, texto = "Guardado") {
  const anterior = useRef<string | null | undefined>(null);
  useEffect(() => {
    if (mensaje && mensaje !== anterior.current) {
      window.dispatchEvent(new CustomEvent(EVENTO, { detail: texto }));
    }
    anterior.current = mensaje;
  }, [mensaje, texto]);
}

/**
 * Aviso flotante (abajo a la derecha, 2,5 s). Va una sola vez en AdminShell
 * y escucha el evento que dispara `useAvisoGuardado`.
 */
export function AvisoGuardado() {
  const [aviso, setAviso] = useState<{ texto: string; n: number } | null>(null);

  useEffect(() => {
    function alRecibir(e: Event) {
      const texto = (e as CustomEvent<string>).detail || "Guardado";
      setAviso((previo) => ({ texto, n: (previo?.n ?? 0) + 1 }));
    }
    window.addEventListener(EVENTO, alRecibir);
    return () => window.removeEventListener(EVENTO, alRecibir);
  }, []);

  useEffect(() => {
    if (!aviso) return;
    const id = setTimeout(() => setAviso(null), 2500);
    return () => clearTimeout(id);
  }, [aviso]);

  if (!aviso) return null;
  return (
    <div
      key={aviso.n}
      aria-hidden="true"
      className="pointer-events-none fixed bottom-7 right-7 z-30 flex animate-ga-toast items-center gap-3 rounded-16 bg-admin-texto px-4.5 py-3.5 font-semibold text-admin-fondo shadow-modal-toast"
    >
      <span className="flex h-[26px] w-[26px] items-center justify-center rounded-full bg-ga-verde text-white">
        <IconoCheck tamano={14} grosor={2.5} />
      </span>
      {aviso.texto}
    </div>
  );
}
