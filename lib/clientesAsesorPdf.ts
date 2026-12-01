import type { PDFPage } from "pdf-lib";
import { ajustarAncho, textoSeguroPdf } from "@/lib/carnePdf";
import { COLORES_PDF, crearDocumentoPlantilla } from "@/lib/plantillaPdf";

/**
 * PDF «Clientes del asesor»: tabla con los datos principales de los clientes
 * de un asesor, sobre la plantilla de la cooperativa (lib/plantillaPdf.ts).
 * Función pura (sin acceso a la base): quien la llama decide QUÉ columnas van
 * según el rol (el admin ve más que el asesor) y ya validó en el servidor que
 * puede pedir este listado.
 */

export type ColumnaListado = {
  titulo: string;
  /** Peso relativo del ancho de la columna. */
  peso: number;
};

export type DatosListadoClientes = {
  asesorNombre: string;
  /** «1 de diciembre de 2026». */
  fechaTexto: string;
  columnas: ColumnaListado[];
  /** Una fila por cliente, con tantos textos como columnas. */
  filas: string[][];
  /** Texto bajo el título (p. ej. «12 asociados · 3 afiliaciones en trámite»). */
  resumen?: string;
};

const ALTO_FILA = 21;
const ALTO_ENCABEZADO = 24;

/** «12 asociados · 3 afiliaciones en trámite». */
export function textoResumenClientes(asociados: number, enTramite: number): string {
  const a = `${asociados} ${asociados === 1 ? "asociado" : "asociados"}`;
  if (enTramite === 0) return a;
  return `${a} · ${enTramite} ${enTramite === 1 ? "afiliación en trámite" : "afiliaciones en trámite"}`;
}

/** Nombre de archivo seguro: «clientes-juan-perez.pdf». */
export function nombreArchivoListado(asesorNombre: string): string {
  const base = asesorNombre
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return `clientes-${base || "asesor"}.pdf`;
}

export async function generarListadoClientesPdf(datos: DatosListadoClientes): Promise<Uint8Array> {
  const doc = await crearDocumentoPlantilla({
    titulo: `Clientes de ${datos.asesorNombre}`,
    subtitulo: `Generado el ${datos.fechaTexto}${datos.resumen ? ` · ${datos.resumen}` : ""}`,
    orientacion: "horizontal",
  });
  const { normal, negrita, margen, ancho } = doc;

  const anchoTabla = ancho - margen * 2;
  const sumaPesos = datos.columnas.reduce((s, c) => s + c.peso, 0) || 1;
  const anchos = datos.columnas.map((c) => (c.peso / sumaPesos) * anchoTabla);

  let pagina: PDFPage;
  let y: number;

  const empezarPagina = () => {
    ({ pagina, y } = doc.nuevaPagina());
    pagina.drawRectangle({ x: margen, y: y - ALTO_ENCABEZADO, width: anchoTabla, height: ALTO_ENCABEZADO, color: COLORES_PDF.verdeOscuro });
    let x = margen;
    datos.columnas.forEach((c, i) => {
      const t = ajustarAncho(textoSeguroPdf(c.titulo), negrita, 9.5, anchos[i] - 12);
      pagina.drawText(t, { x: x + 6, y: y - 16, size: 9.5, font: negrita, color: COLORES_PDF.blanco });
      x += anchos[i];
    });
    y -= ALTO_ENCABEZADO;
  };

  empezarPagina();

  if (datos.filas.length === 0) {
    pagina!.drawText("Este asesor todavía no tiene clientes.", {
      x: margen + 6,
      y: y! - 22,
      size: 11,
      font: normal,
      color: COLORES_PDF.texto2,
    });
  }

  datos.filas.forEach((fila, indice) => {
    if (y - ALTO_FILA < doc.yMinimo) empezarPagina();
    if (indice % 2 === 1) {
      // Franja semitransparente: deja ver la marca de agua.
      pagina.drawRectangle({ x: margen, y: y - ALTO_FILA, width: anchoTabla, height: ALTO_FILA, color: COLORES_PDF.menta, opacity: 0.45 });
    }
    let x = margen;
    datos.columnas.forEach((_, i) => {
      const t = ajustarAncho(textoSeguroPdf(fila[i] ?? ""), normal, 9.5, anchos[i] - 12);
      pagina.drawText(t, { x: x + 6, y: y - 14.5, size: 9.5, font: normal, color: COLORES_PDF.texto });
      x += anchos[i];
    });
    pagina.drawLine({
      start: { x: margen, y: y - ALTO_FILA },
      end: { x: margen + anchoTabla, y: y - ALTO_FILA },
      thickness: 0.5,
      color: COLORES_PDF.linea,
    });
    y -= ALTO_FILA;
  });

  return doc.terminar();
}
