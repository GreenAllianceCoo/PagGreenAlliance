"use client";

import Image from "next/image";
import { useState, type CSSProperties } from "react";
import styles from "./MatrizCirculos.module.css";

// La novena casilla empieza vacía, pero también tiene un fragmento del escudo.
const COLORES = [
  "bg-ga-verde",
  "bg-ga-navy",
  "bg-ga-ambar",
  "bg-ga-menta",
  "bg-ga-verde-oscuro",
  // «-fijo»: la ilustración se ve igual en modo claro y oscuro.
  "bg-ga-ambar-fondo-fuerte-fijo",
  "bg-ga-blanco-fijo ring-inset ring-ga-verde ring-[3px]",
  "bg-ga-navy-claro",
  null,
];

export function MatrizCirculos() {
  const [pausada, setPausada] = useState(false);

  return (
    <>
      <div className={styles.matriz} aria-hidden="true" data-pausada={pausada}>
        {COLORES.map((color, i) => (
          <div
            key={i}
            className={styles.casilla}
            style={{ "--columna": i % 3, "--fila": Math.floor(i / 3) } as CSSProperties}
          >
            {color && (
              <div className={`${styles.punto} ${color} shadow-md`}>
                {i === 1 && (
                  <Image
                    src="/logos/blanco/green-alliance-isotipo-blanco.svg"
                    alt=""
                    width={42}
                    height={42}
                    loading="eager"
                    className="h-auto w-[52%]"
                  />
                )}
              </div>
            )}
          </div>
        ))}
      </div>
      <button
        type="button"
        aria-label={pausada ? "Reanudar animación del escudo" : "Pausar animación del escudo"}
        onClick={() => setPausada(!pausada)}
        className="absolute left-0 top-0 flex h-11 w-11 items-center justify-center rounded-full text-ga-verde-oscuro focus-visible:outline focus-visible:outline-2 focus-visible:outline-ga-verde motion-reduce:hidden"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true" className="h-8 w-8 rounded-full bg-white/90 p-1.5 shadow-sm">
          <path fill="currentColor" d={pausada ? "M7 4v16l13-8z" : "M6 5h4v14H6zm8 0h4v14h-4z"} />
        </svg>
      </button>
    </>
  );
}
