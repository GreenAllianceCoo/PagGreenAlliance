"use client";

import { useEffect, useRef, type PointerEvent, type ReactNode } from "react";
import styles from "./Carne.module.css";

/** El marco queda quieto para medir el cursor aunque el plano interior se incline. */
export function RelieveCarne({ children }: { children: ReactNode }) {
  const cuadro = useRef<number | null>(null);

  function cancelar() {
    if (cuadro.current !== null) cancelAnimationFrame(cuadro.current);
    cuadro.current = null;
  }

  useEffect(() => cancelar, []);

  function inclinar(evento: PointerEvent<HTMLDivElement>) {
    if (evento.pointerType !== "mouse" || !window.matchMedia("(prefers-reduced-motion: no-preference)").matches) return;

    const { currentTarget: marco, clientX, clientY } = evento;
    cancelar();
    cuadro.current = requestAnimationFrame(() => {
      cuadro.current = null;
      const { left, top, width, height } = marco.getBoundingClientRect();
      if (!width || !height) return;
      const x = (clientX - left) / width - 0.5;
      const y = (clientY - top) / height - 0.5;
      marco.style.setProperty("--giro-x", `${-6 * y}deg`);
      marco.style.setProperty("--giro-y", `${8 * x}deg`);
      marco.style.setProperty("--luz", `${x * 95}%`);
    });
  }

  function presionar(evento: PointerEvent<HTMLDivElement>) {
    if (evento.pointerType === "touch") evento.currentTarget.setAttribute("data-presionado", "");
  }

  function soltar(evento: PointerEvent<HTMLDivElement>) {
    cancelar();
    evento.currentTarget.removeAttribute("data-presionado");
    for (const nombre of ["--giro-x", "--giro-y", "--luz"]) evento.currentTarget.style.removeProperty(nombre);
  }

  return (
    <div
      className={styles.marco}
      onPointerMove={inclinar}
      onPointerDown={presionar}
      onPointerUp={soltar}
      onPointerLeave={soltar}
      onPointerCancel={soltar}
    >
      <div className={styles.plano}>{children}</div>
    </div>
  );
}
