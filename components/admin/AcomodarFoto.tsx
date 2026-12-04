"use client";

import { useEffect, useRef } from "react";
import {
  LADO_FOTO_FINAL,
  ZOOM_MAXIMO,
  ZOOM_MINIMO,
  areaDeRecorte,
  cambiarZoom,
  moverRecorte,
  posicionEnVisor,
  type Recorte,
} from "@/lib/equipo/recorteFoto";

export const LADO_VISOR = 200;

export type FotoParaAcomodar = { src: string; ancho: number; alto: number; imagen: HTMLImageElement };

type Props = {
  foto: FotoParaAcomodar;
  recorte: Recorte;
  onCambio: (r: Recorte) => void;
  idAyuda: string;
};

/**
 * Visor redondo para mover (arrastrar) y acercar (barra o rueda) la foto antes
 * de guardarla. Usa eventos de mouse y touch, no Pointer Events, para que
 * funcione en los Mac antiguos (Safari 12). Con el teclado: flechas para mover,
 * + y − para acercar.
 */
export function AcomodarFoto({ foto, recorte, onCambio, idAyuda }: Props) {
  const visorRef = useRef<HTMLDivElement>(null);
  // Los oyentes nativos leen siempre el último valor sin volver a registrarse.
  const ultimo = useRef({ recorte, onCambio, foto });
  useEffect(() => {
    ultimo.current = { recorte, onCambio, foto };
  });

  useEffect(() => {
    const visor = visorRef.current;
    if (!visor) return;
    let previo: { x: number; y: number } | null = null;
    let distanciaPrevia: number | null = null;

    function aplicar(r: Recorte, cambiar: (r: Recorte) => void) {
      ultimo.current = { ...ultimo.current, recorte: r };
      cambiar(r);
    }
    function mover(x: number, y: number) {
      if (!previo) return;
      const { recorte: r, onCambio: cambiar, foto: f } = ultimo.current;
      aplicar(moverRecorte(f.ancho, f.alto, r, x - previo.x, y - previo.y, LADO_VISOR), cambiar);
      previo = { x, y };
    }
    function alMoverMouse(ev: MouseEvent) {
      ev.preventDefault();
      mover(ev.clientX, ev.clientY);
    }
    function alSoltarMouse() {
      previo = null;
      window.removeEventListener("mousemove", alMoverMouse);
      window.removeEventListener("mouseup", alSoltarMouse);
    }
    function alBajarMouse(ev: MouseEvent) {
      if (ev.button !== 0) return;
      ev.preventDefault();
      previo = { x: ev.clientX, y: ev.clientY };
      window.addEventListener("mousemove", alMoverMouse);
      window.addEventListener("mouseup", alSoltarMouse);
    }
    function distancia(t: TouchList) {
      return Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
    }
    function alTocar(ev: TouchEvent) {
      ev.preventDefault();
      if (ev.touches.length === 1) {
        previo = { x: ev.touches[0].clientX, y: ev.touches[0].clientY };
        distanciaPrevia = null;
      } else if (ev.touches.length === 2) {
        previo = null;
        distanciaPrevia = distancia(ev.touches);
      }
    }
    function alArrastrarDedo(ev: TouchEvent) {
      ev.preventDefault();
      if (ev.touches.length === 1) {
        mover(ev.touches[0].clientX, ev.touches[0].clientY);
      } else if (ev.touches.length === 2 && distanciaPrevia) {
        const d = distancia(ev.touches);
        const { recorte: r, onCambio: cambiar, foto: f } = ultimo.current;
        aplicar(cambiarZoom(f.ancho, f.alto, r, r.zoom * (d / distanciaPrevia)), cambiar);
        distanciaPrevia = d;
      }
    }
    function alSoltarDedo(ev: TouchEvent) {
      if (ev.touches.length === 0) {
        previo = null;
        distanciaPrevia = null;
      } else {
        alTocar(ev);
      }
    }
    function alRueda(ev: WheelEvent) {
      ev.preventDefault();
      const { recorte: r, onCambio: cambiar, foto: f } = ultimo.current;
      aplicar(cambiarZoom(f.ancho, f.alto, r, r.zoom * Math.exp(-ev.deltaY * 0.002)), cambiar);
    }

    visor.addEventListener("mousedown", alBajarMouse);
    visor.addEventListener("touchstart", alTocar, { passive: false });
    visor.addEventListener("touchmove", alArrastrarDedo, { passive: false });
    visor.addEventListener("touchend", alSoltarDedo);
    visor.addEventListener("touchcancel", alSoltarDedo);
    visor.addEventListener("wheel", alRueda, { passive: false });
    return () => {
      alSoltarMouse();
      visor.removeEventListener("mousedown", alBajarMouse);
      visor.removeEventListener("touchstart", alTocar);
      visor.removeEventListener("touchmove", alArrastrarDedo);
      visor.removeEventListener("touchend", alSoltarDedo);
      visor.removeEventListener("touchcancel", alSoltarDedo);
      visor.removeEventListener("wheel", alRueda);
    };
  }, []);

  function alTeclado(ev: React.KeyboardEvent<HTMLDivElement>) {
    const paso = ev.shiftKey ? 20 : 6;
    const movimientos: Record<string, [number, number]> = {
      ArrowLeft: [paso, 0],
      ArrowRight: [-paso, 0],
      ArrowUp: [0, paso],
      ArrowDown: [0, -paso],
    };
    if (movimientos[ev.key]) {
      ev.preventDefault();
      const [dx, dy] = movimientos[ev.key];
      onCambio(moverRecorte(foto.ancho, foto.alto, recorte, dx, dy, LADO_VISOR));
    } else if (ev.key === "+" || ev.key === "=" || ev.key === "-") {
      ev.preventDefault();
      onCambio(cambiarZoom(foto.ancho, foto.alto, recorte, recorte.zoom * (ev.key === "-" ? 1 / 1.1 : 1.1)));
    }
  }

  const pos = posicionEnVisor(foto.ancho, foto.alto, recorte, LADO_VISOR);

  return (
    <div className="flex flex-col items-center gap-3">
      <div
        ref={visorRef}
        role="img"
        aria-label="Vista de cómo quedará la foto en el círculo"
        aria-describedby={idAyuda}
        tabIndex={0}
        onKeyDown={alTeclado}
        className="relative cursor-move select-none overflow-hidden rounded-full bg-[#E6EBEF] outline-none focus-visible:shadow-[0_0_0_3px_var(--ga-verde)]"
        style={{ width: LADO_VISOR, height: LADO_VISOR, touchAction: "none", WebkitUserSelect: "none" }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- vista previa local (blob:) */}
        <img
          src={foto.src}
          alt=""
          draggable={false}
          className="pointer-events-none absolute max-w-none"
          style={{ left: pos.izquierda, top: pos.arriba, width: pos.ancho, height: pos.alto }}
        />
      </div>
      <label className="flex w-full max-w-[240px] items-center gap-2.5 text-13 font-semibold text-ga-texto-2">
        <span aria-hidden="true" className="text-16 leading-none">
          −
        </span>
        <span className="sr-only">Acercar o alejar la foto</span>
        <input
          type="range"
          min={ZOOM_MINIMO}
          max={ZOOM_MAXIMO}
          step={0.01}
          value={recorte.zoom}
          onChange={(ev) => onCambio(cambiarZoom(foto.ancho, foto.alto, recorte, Number(ev.target.value)))}
          className="min-w-0 grow accent-[var(--ga-verde)]"
        />
        <span aria-hidden="true" className="text-16 leading-none">
          +
        </span>
      </label>
      <span id={idAyuda} className="text-center text-12 text-ga-texto-3">
        Arrastra la foto para acomodarla y usa la barra para acercarla. Así se verá en «Quiénes somos».
      </span>
    </div>
  );
}

/** Carga la imagen elegida y devuelve su tamaño real (sirve también en Safari 12, sin createImageBitmap). */
export function cargarFoto(archivo: File): Promise<FotoParaAcomodar> {
  return new Promise((resolver, rechazar) => {
    const src = URL.createObjectURL(archivo);
    const img = new Image();
    img.onload = () => resolver({ src, ancho: img.naturalWidth, alto: img.naturalHeight, imagen: img });
    img.onerror = () => {
      URL.revokeObjectURL(src);
      rechazar(new Error("No se pudo leer la imagen"));
    };
    img.src = src;
  });
}

/**
 * Recorta el cuadrado elegido a 800×800 en JPEG. Es síncrono (toDataURL) para
 * poder llamarlo dentro de la acción del formulario sin perder la transición.
 */
export function recortarFoto(foto: FotoParaAcomodar, recorte: Recorte): File | null {
  try {
    const { x, y, lado } = areaDeRecorte(foto.ancho, foto.alto, recorte);
    const salida = Math.min(LADO_FOTO_FINAL, Math.round(lado));
    const lienzo = document.createElement("canvas");
    lienzo.width = salida;
    lienzo.height = salida;
    const contexto = lienzo.getContext("2d");
    if (!contexto) return null;
    contexto.imageSmoothingEnabled = true;
    contexto.imageSmoothingQuality = "high";
    contexto.drawImage(foto.imagen, x, y, lado, lado, 0, 0, salida, salida);
    const dataUrl = lienzo.toDataURL("image/jpeg", 0.88);
    const binario = atob(dataUrl.split(",")[1] ?? "");
    const bytes = new Uint8Array(binario.length);
    for (let i = 0; i < binario.length; i++) bytes[i] = binario.charCodeAt(i);
    return new File([bytes], "foto.jpg", { type: "image/jpeg" });
  } catch {
    return null;
  }
}
