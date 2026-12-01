import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFImage, type PDFPage } from "pdf-lib";
import { ajustarAncho, textoSeguroPdf } from "@/lib/carnePdf";
import { LOGO_COLOR_PNG_BASE64 } from "@/lib/logoColorPdf";

/**
 * Plantilla PDF de la cooperativa (pedido de Sebas, 1-dic-2026): hoja blanca
 * con el logo completo grande arriba a la izquierda, marca de agua grande con
 * el logo completo en el centro de CADA página y pie con aviso de datos
 * personales y número de página. Cualquier documento nuevo de la cooperativa
 * debe partir de aquí para que todos se vean igual.
 */

export const COLORES_PDF = {
  verdeOscuro: rgb(0x14 / 255, 0x49 / 255, 0x3a / 255),
  verde: rgb(0x1e / 255, 0x66 / 255, 0x52 / 255),
  navy: rgb(0x1b / 255, 0x36 / 255, 0x5d / 255),
  mentaSuave: rgb(0xf1 / 255, 0xf8 / 255, 0xf4 / 255),
  menta: rgb(0xd6 / 255, 0xee / 255, 0xe2 / 255),
  texto: rgb(0x1b / 255, 0x24 / 255, 0x30 / 255),
  texto2: rgb(0x55 / 255, 0x60 / 255, 0x6e / 255),
  linea: rgb(0xdf / 255, 0xe4 / 255, 0xe8 / 255),
  blanco: rgb(1, 1, 1),
};

export type Orientacion = "vertical" | "horizontal";

export type DocumentoPlantilla = {
  pdf: PDFDocument;
  normal: PDFFont;
  negrita: PDFFont;
  ancho: number;
  alto: number;
  margen: number;
  /** Agrega una página con el membrete y devuelve la página y la «y» donde empieza el contenido. */
  nuevaPagina: () => { pagina: PDFPage; y: number };
  /** Límite inferior del contenido (encima del pie). */
  yMinimo: number;
  /** Escribe el pie en todas las páginas y devuelve los bytes. Llamar una sola vez, al final. */
  terminar: () => Promise<Uint8Array>;
};

const AVISO_DATOS = "Documento confidencial: contiene datos personales protegidos (Ley 1581 de 2012). No lo compartas.";

export async function crearDocumentoPlantilla(opciones: {
  titulo: string;
  subtitulo?: string;
  orientacion?: Orientacion;
  /** Pie: aviso de datos personales (por defecto sí). */
  avisoDatosPersonales?: boolean;
}): Promise<DocumentoPlantilla> {
  const horizontal = opciones.orientacion === "horizontal";
  const ancho = horizontal ? 842 : 595; // A4
  const alto = horizontal ? 595 : 842;
  const margen = 36;

  const pdf = await PDFDocument.create();
  pdf.setTitle(textoSeguroPdf(`${opciones.titulo} · Cooperativa Green Alliance`));
  pdf.setAuthor("Cooperativa Green Alliance");
  pdf.setCreator("greenallianceco.com");
  const normal = await pdf.embedFont(StandardFonts.Helvetica);
  const negrita = await pdf.embedFont(StandardFonts.HelveticaBold);
  const logo: PDFImage = await pdf.embedPng(Buffer.from(LOGO_COLOR_PNG_BASE64, "base64"));
  const proporcion = logo.width / logo.height;

  const paginas: PDFPage[] = [];
  const altoPie = 34;

  const nuevaPagina = () => {
    const pagina = pdf.addPage([ancho, alto]);
    paginas.push(pagina);

    // Marca de agua: logo completo, grande y tenue, centrado (se dibuja primero: queda debajo del contenido).
    const anchoMarca = Math.min(ancho * 0.72, (alto - 160) * proporcion);
    const altoMarca = anchoMarca / proporcion;
    pagina.drawImage(logo, {
      x: (ancho - anchoMarca) / 2,
      y: (alto - altoMarca) / 2 - 10,
      width: anchoMarca,
      height: altoMarca,
      opacity: 0.07,
    });

    // Membrete: logo grande arriba a la izquierda
    const altoLogo = horizontal ? 92 : 104;
    const anchoLogo = altoLogo * proporcion;
    const yLogo = alto - margen + 8 - altoLogo;
    pagina.drawImage(logo, { x: margen - 6, y: yLogo, width: anchoLogo, height: altoLogo });

    // Título y subtítulo, alineados a la derecha del logo
    const xTexto = margen + anchoLogo + 10;
    const anchoTexto = ancho - margen - xTexto;
    const titulo = ajustarAncho(textoSeguroPdf(opciones.titulo), negrita, 18, anchoTexto);
    pagina.drawText(titulo, {
      x: ancho - margen - negrita.widthOfTextAtSize(titulo, 18),
      y: yLogo + altoLogo / 2 + 4,
      size: 18,
      font: negrita,
      color: COLORES_PDF.navy,
    });
    if (opciones.subtitulo) {
      const sub = ajustarAncho(textoSeguroPdf(opciones.subtitulo), normal, 10.5, anchoTexto);
      pagina.drawText(sub, {
        x: ancho - margen - normal.widthOfTextAtSize(sub, 10.5),
        y: yLogo + altoLogo / 2 - 14,
        size: 10.5,
        font: normal,
        color: COLORES_PDF.texto2,
      });
    }

    // Línea verde bajo el membrete
    const yLinea = yLogo - 8;
    pagina.drawRectangle({ x: margen, y: yLinea, width: ancho - margen * 2, height: 2.5, color: COLORES_PDF.verde });

    return { pagina, y: yLinea - 16 };
  };

  const terminar = async () => {
    paginas.forEach((p, i) => {
      p.drawLine({
        start: { x: margen, y: margen + 4 },
        end: { x: ancho - margen, y: margen + 4 },
        thickness: 0.6,
        color: COLORES_PDF.linea,
      });
      const izquierda = opciones.avisoDatosPersonales === false ? "Cooperativa Green Alliance · greenallianceco.com" : AVISO_DATOS;
      p.drawText(ajustarAncho(izquierda, normal, 8.5, ancho - margen * 2 - 90), {
        x: margen,
        y: margen - 10,
        size: 8.5,
        font: normal,
        color: COLORES_PDF.texto2,
      });
      const num = `Página ${i + 1} de ${paginas.length}`;
      p.drawText(num, {
        x: ancho - margen - normal.widthOfTextAtSize(num, 8.5),
        y: margen - 10,
        size: 8.5,
        font: normal,
        color: COLORES_PDF.texto2,
      });
    });
    return pdf.save();
  };

  return { pdf, normal, negrita, ancho, alto, margen, nuevaPagina, yMinimo: margen + altoPie, terminar };
}
