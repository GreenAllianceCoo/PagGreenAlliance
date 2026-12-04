import { describe, expect, it } from "vitest";
import {
  ajustarRecorte,
  areaDeRecorte,
  cambiarZoom,
  moverRecorte,
  posicionEnVisor,
  recorteInicial,
} from "@/lib/equipo/recorteFoto";

describe("recorte de la foto del equipo", () => {
  it("parte centrado y, en fotos verticales, un poco hacia arriba", () => {
    expect(recorteInicial(1200, 800)).toEqual({ cx: 600, cy: 400, zoom: 1 });
    const vertical = recorteInicial(1000, 1600);
    expect(vertical.cx).toBe(500);
    expect(vertical.cy).toBe(500 + 600 * 0.15);
  });

  it("nunca deja ver fuera de la imagen", () => {
    expect(ajustarRecorte(1000, 1600, { cx: -50, cy: 99999, zoom: 1 })).toEqual({ cx: 500, cy: 1100, zoom: 1 });
    expect(ajustarRecorte(1000, 1000, { cx: 500, cy: 500, zoom: 10 }).zoom).toBe(4);
    expect(ajustarRecorte(1000, 1000, { cx: 500, cy: 500, zoom: 0.2 }).zoom).toBe(1);
  });

  it("arrastrar mueve la foto en la misma dirección que el dedo", () => {
    const r = { cx: 500, cy: 800, zoom: 1 };
    // Visor de 250 px para un cuadrado de 1000 px de imagen: 1 px de pantalla = 4 px de imagen.
    const movido = moverRecorte(1000, 1600, r, 0, 50, 250);
    expect(movido.cy).toBe(600);
    const pos = posicionEnVisor(1000, 1600, movido, 250);
    expect(pos.arriba).toBe(125 - 600 / 4);
  });

  it("el zoom achica el cuadrado recortado y lo mantiene dentro", () => {
    const r = cambiarZoom(1000, 1600, { cx: 500, cy: 300, zoom: 1 }, 2);
    expect(areaDeRecorte(1000, 1600, r)).toEqual({ x: 250, y: 50, lado: 500 });
    const borde = areaDeRecorte(1000, 1600, { cx: 0, cy: 0, zoom: 2 });
    expect(borde).toEqual({ x: 0, y: 0, lado: 500 });
  });
});
