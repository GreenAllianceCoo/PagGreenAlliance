/**
 * Cuentas del editor «Acomodar foto» de Admin → Asesores → Editar (pedido de
 * Sebas, 2026-12-04): la foto se mueve y se acerca dentro del círculo donde se
 * verá en «Quiénes somos», y se guarda el cuadrado que queda dentro.
 *
 * Todo en píxeles de la imagen original. Funciones puras (se prueban en Node).
 */

export const ZOOM_MINIMO = 1;
export const ZOOM_MAXIMO = 4;
/** Lado de la foto que se sube (las tarjetas la muestran a 132 px; 800 sobra para pantallas retina). */
export const LADO_FOTO_FINAL = 800;

export type Recorte = {
  /** Centro del cuadrado visible, en píxeles de la imagen. */
  cx: number;
  cy: number;
  /** 1 = el lado corto de la imagen llena el círculo. */
  zoom: number;
};

export function limitar(valor: number, minimo: number, maximo: number) {
  return Math.min(maximo, Math.max(minimo, valor));
}

/** Lado del cuadrado visible (en píxeles de la imagen) para un zoom dado. */
export function ladoVisible(ancho: number, alto: number, zoom: number) {
  return Math.min(ancho, alto) / limitar(zoom, ZOOM_MINIMO, ZOOM_MAXIMO);
}

/** Mantiene el cuadrado visible dentro de la imagen (nunca deja bordes vacíos en el círculo). */
export function ajustarRecorte(ancho: number, alto: number, r: Recorte): Recorte {
  const zoom = limitar(r.zoom, ZOOM_MINIMO, ZOOM_MAXIMO);
  const mitad = ladoVisible(ancho, alto, zoom) / 2;
  return {
    zoom,
    cx: limitar(r.cx, mitad, ancho - mitad),
    cy: limitar(r.cy, mitad, alto - mitad),
  };
}

/**
 * Punto de partida: centrado en horizontal y, si la foto es vertical, un poco
 * hacia arriba, donde suele estar la cara.
 */
export function recorteInicial(ancho: number, alto: number): Recorte {
  const lado = Math.min(ancho, alto);
  const cy = alto > ancho ? lado / 2 + (alto - lado) * 0.15 : alto / 2;
  return ajustarRecorte(ancho, alto, { cx: ancho / 2, cy, zoom: 1 });
}

/** Arrastrar `dx`,`dy` píxeles de pantalla en un visor de `ladoVisor` px. */
export function moverRecorte(ancho: number, alto: number, r: Recorte, dx: number, dy: number, ladoVisor: number): Recorte {
  const escala = ladoVisor / ladoVisible(ancho, alto, r.zoom);
  return ajustarRecorte(ancho, alto, { ...r, cx: r.cx - dx / escala, cy: r.cy - dy / escala });
}

/** Cambia el zoom dejando quieto el centro (y lo vuelve a encajar). */
export function cambiarZoom(ancho: number, alto: number, r: Recorte, zoom: number): Recorte {
  return ajustarRecorte(ancho, alto, { ...r, zoom });
}

/** Dónde y de qué tamaño se dibuja la imagen dentro del visor (px de pantalla). */
export function posicionEnVisor(ancho: number, alto: number, r: Recorte, ladoVisor: number) {
  const escala = ladoVisor / ladoVisible(ancho, alto, r.zoom);
  return {
    izquierda: ladoVisor / 2 - r.cx * escala,
    arriba: ladoVisor / 2 - r.cy * escala,
    ancho: ancho * escala,
    alto: alto * escala,
  };
}

/** Cuadrado de la imagen original que se recorta (para drawImage). */
export function areaDeRecorte(ancho: number, alto: number, r: Recorte) {
  const a = ajustarRecorte(ancho, alto, r);
  const lado = ladoVisible(ancho, alto, a.zoom);
  return { x: a.cx - lado / 2, y: a.cy - lado / 2, lado };
}
