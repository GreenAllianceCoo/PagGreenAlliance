import { deflateRawSync } from "node:zlib";
import { LOGO_PNG_ALTO, LOGO_PNG_ANCHO, LOGO_PNG_BASE64 } from "./logo";
import { textoSeguro, type Celda, type TablaExportar, type TipoColumna } from "./tabla";

/**
 * Archivo .xlsx sin dependencias: un ZIP (comprimido con zlib de Node) con el
 * XML de una hoja con formato Green Alliance:
 * - encabezado con el logo, el nombre de la lista y los datos de la descarga;
 * - los datos como «Tabla de Excel» (botones para ordenar, filtrar y buscar en
 *   cada columna, filas en franjas verdes), con los títulos fijos al bajar;
 * - pesos con formato «$ 1.300.000», porcentajes, y fechas como texto
 *   AAAA-MM-DD (para no depender de la zona horaria).
 */

// ---------------------------------------------------------------- ZIP mínimo
const TABLA_CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

export function crc32(datos: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < datos.length; i++) c = TABLA_CRC[(c ^ datos[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** ZIP con «deflate» (método 8). Fecha fija para que el archivo sea reproducible. */
export function crearZip(archivos: { nombre: string; contenido: string | Buffer }[]): Buffer {
  const locales: Buffer[] = [];
  const centrales: Buffer[] = [];
  let desplazamiento = 0;
  const FECHA_DOS = ((2026 - 1980) << 9) | (1 << 5) | 1; // 1-ene-2026
  for (const a of archivos) {
    const nombre = Buffer.from(a.nombre, "utf8");
    const datos = typeof a.contenido === "string" ? Buffer.from(a.contenido, "utf8") : a.contenido;
    const comprimido = deflateRawSync(datos);
    const crc = crc32(datos);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6); // nombres en UTF-8
    local.writeUInt16LE(8, 8);
    local.writeUInt16LE(0, 10);
    local.writeUInt16LE(FECHA_DOS, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(comprimido.length, 18);
    local.writeUInt32LE(datos.length, 22);
    local.writeUInt16LE(nombre.length, 26);
    local.writeUInt16LE(0, 28);
    locales.push(local, nombre, comprimido);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(8, 10);
    central.writeUInt16LE(0, 12);
    central.writeUInt16LE(FECHA_DOS, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(comprimido.length, 20);
    central.writeUInt32LE(datos.length, 24);
    central.writeUInt16LE(nombre.length, 28);
    central.writeUInt32LE(desplazamiento, 42);
    centrales.push(central, nombre);
    desplazamiento += local.length + nombre.length + comprimido.length;
  }
  const tamCentral = centrales.reduce((s, b) => s + b.length, 0);
  const fin = Buffer.alloc(22);
  fin.writeUInt32LE(0x06054b50, 0);
  fin.writeUInt16LE(archivos.length, 8);
  fin.writeUInt16LE(archivos.length, 10);
  fin.writeUInt32LE(tamCentral, 12);
  fin.writeUInt32LE(desplazamiento, 16);
  return Buffer.concat([...locales, ...centrales, fin]);
}

// ---------------------------------------------------------------- Hoja
function xml(texto: string): string {
  // Quita caracteres de control que el XML no admite y escapa los especiales.
  return texto
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** «A», «B», …, «Z», «AA»… */
export function letraColumna(indice: number): string {
  let n = indice + 1;
  let letras = "";
  while (n > 0) {
    const r = (n - 1) % 26;
    letras = String.fromCharCode(65 + r) + letras;
    n = Math.floor((n - 1) / 26);
  }
  return letras;
}

/** Encabezado de marca sobre la tabla. */
export type EncabezadoXlsx = {
  /** «Lista de créditos». */
  titulo: string;
  /** Líneas pequeñas bajo el título: fecha de descarga, filtros, filas. */
  lineas: string[];
};

/** Fila (1-based) de los títulos de la tabla: debajo del logo y del encabezado. */
export const FILA_TITULOS = 6;

/** Índice de estilo (styles.xml): 0 normal, 1 títulos de la tabla, 2 pesos, 3 porcentaje, 4 número, 5 título, 6 línea gris. */
const ESTILO: Record<TipoColumna, number> = { texto: 0, fecha: 0, pesos: 2, porcentaje: 3, numero: 4 };

function celdaTexto(ref: string, texto: string, estilo = 0): string {
  return `<c r="${ref}" t="inlineStr"${estilo ? ` s="${estilo}"` : ""}><is><t xml:space="preserve">${xml(texto)}</t></is></c>`;
}

function celdaXml(ref: string, valor: Celda, tipo: TipoColumna): string {
  if (valor === null || valor === undefined || valor === "") return "";
  if (typeof valor === "number" && Number.isFinite(valor)) {
    return `<c r="${ref}" s="${ESTILO[tipo]}"><v>${valor}</v></c>`;
  }
  return celdaTexto(ref, textoSeguro(String(valor)));
}

/** Títulos únicos y no vacíos (una Tabla de Excel no admite títulos repetidos). */
export function titulosUnicos(titulos: string[]): string[] {
  const vistos = new Map<string, number>();
  return titulos.map((t, i) => {
    const base = t.trim() || `Columna ${i + 1}`;
    const clave = base.toLowerCase();
    const n = (vistos.get(clave) ?? 0) + 1;
    vistos.set(clave, n);
    return n === 1 ? base : `${base} ${n}`;
  });
}

/** Ancho del logo en la hoja (px) y su alto según la proporción del PNG. */
const LOGO_ANCHO_PX = 126;
const LOGO_ALTO_PX = Math.round((LOGO_ANCHO_PX * LOGO_PNG_ALTO) / LOGO_PNG_ANCHO);
const EMU_POR_PX = 9525;

function hojaXml(tabla: TablaExportar, encabezado: EncabezadoXlsx, titulos: string[]): string {
  const anchos = tabla.columnas.map((c, i) => {
    const largo = Math.max(c.titulo.length + 3, ...tabla.filas.slice(0, 500).map((f) => String(f[i] ?? "").length + (c.tipo === "pesos" ? 4 : 0)));
    return Math.min(60, Math.max(10, largo + 2));
  });
  // La columna A lleva el logo: que quepa (≈ 7 px por unidad de ancho).
  anchos[0] = Math.max(anchos[0] ?? 0, Math.ceil(LOGO_ANCHO_PX / 7) + 3);
  const cols = anchos.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join("");
  const ultima = letraColumna(tabla.columnas.length - 1);
  const filasDatos = Math.max(1, tabla.filas.length); // una Tabla necesita al menos una fila
  const ultimaFila = FILA_TITULOS + filasDatos;

  // Filas 1–5: logo en A1:A4 (alto fijo), título y líneas en la columna B.
  const cabecera = [
    `<row r="1" ht="20" customHeight="1"/>`,
    `<row r="2" ht="24" customHeight="1">${celdaTexto("B2", encabezado.titulo, 5)}</row>`,
    `<row r="3" ht="16" customHeight="1">${encabezado.lineas[0] ? celdaTexto("B3", encabezado.lineas[0], 6) : ""}</row>`,
    `<row r="4" ht="16" customHeight="1">${encabezado.lineas.slice(1).length ? celdaTexto("B4", encabezado.lineas.slice(1).join(" · "), 6) : ""}</row>`,
    `<row r="5" ht="14" customHeight="1"/>`,
  ].join("");
  const filaTitulos = `<row r="${FILA_TITULOS}" ht="22" customHeight="1">${titulos
    .map((t, i) => celdaTexto(`${letraColumna(i)}${FILA_TITULOS}`, t, 1))
    .join("")}</row>`;
  const filas = tabla.filas
    .map((f, j) => {
      const r = FILA_TITULOS + 1 + j;
      return `<row r="${r}">${f.map((v, i) => celdaXml(`${letraColumna(i)}${r}`, v, tabla.columnas[i]?.tipo ?? "texto")).join("")}</row>`;
    })
    .join("");
  return (
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">` +
    `<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>` +
    `<dimension ref="A1:${ultima}${ultimaFila}"/>` +
    `<sheetViews><sheetView workbookViewId="0" showGridLines="0">` +
    `<pane ySplit="${FILA_TITULOS}" topLeftCell="A${FILA_TITULOS + 1}" activePane="bottomLeft" state="frozen"/>` +
    `<selection pane="bottomLeft" activeCell="A${FILA_TITULOS + 1}" sqref="A${FILA_TITULOS + 1}"/>` +
    `</sheetView></sheetViews>` +
    `<sheetFormatPr defaultRowHeight="15"/>` +
    `<cols>${cols}</cols><sheetData>${cabecera}${filaTitulos}${filas}</sheetData>` +
    `<pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/>` +
    `<pageSetup orientation="landscape" fitToWidth="1" fitToHeight="0"/>` +
    `<drawing r:id="rId1"/>` +
    `<tableParts count="1"><tablePart r:id="rId2"/></tableParts>` +
    `</worksheet>`
  );
}

function tablaParteXml(tabla: TablaExportar, titulos: string[]): string {
  const ultima = letraColumna(tabla.columnas.length - 1);
  const ref = `A${FILA_TITULOS}:${ultima}${FILA_TITULOS + Math.max(1, tabla.filas.length)}`;
  return (
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<table xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" id="1" name="Lista" displayName="Lista" ref="${ref}" headerRowCount="1">` +
    `<autoFilter ref="${ref}"/>` +
    `<tableColumns count="${titulos.length}">${titulos.map((t, i) => `<tableColumn id="${i + 1}" name="${xml(t)}"/>`).join("")}</tableColumns>` +
    // Medium 7: encabezado y franjas en verde, el más cercano a la marca entre los estilos que trae Excel.
    `<tableStyleInfo name="TableStyleMedium7" showFirstColumn="0" showLastColumn="0" showRowStripes="1" showColumnStripes="0"/>` +
    `</table>`
  );
}

function dibujoXml(): string {
  const cx = LOGO_ANCHO_PX * EMU_POR_PX;
  const cy = LOGO_ALTO_PX * EMU_POR_PX;
  const margen = 4 * EMU_POR_PX;
  return (
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">` +
    `<xdr:oneCellAnchor>` +
    `<xdr:from><xdr:col>0</xdr:col><xdr:colOff>${margen}</xdr:colOff><xdr:row>0</xdr:row><xdr:rowOff>${margen}</xdr:rowOff></xdr:from>` +
    `<xdr:ext cx="${cx}" cy="${cy}"/>` +
    `<xdr:pic><xdr:nvPicPr><xdr:cNvPr id="2" name="Logo Green Alliance" descr="Cooperativa Green Alliance"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr>` +
    `<xdr:blipFill><a:blip r:embed="rId1"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill>` +
    `<xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr>` +
    `</xdr:pic><xdr:clientData/></xdr:oneCellAnchor></xdr:wsDr>`
  );
}

const ESTILOS =
  `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
  `<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
  `<numFmts count="2"><numFmt numFmtId="164" formatCode="&quot;$&quot;\\ #,##0"/><numFmt numFmtId="165" formatCode="0.00%"/></numFmts>` +
  `<fonts count="5">` +
  `<font><sz val="11"/><name val="Calibri"/></font>` +
  `<font><b/><sz val="11"/><name val="Calibri"/></font>` +
  // Verde de la marca (--ga-verde #1e6652) para el título.
  `<font><b/><sz val="16"/><color rgb="FF1E6652"/><name val="Calibri"/></font>` +
  `<font><sz val="10"/><color rgb="FF5B6B73"/><name val="Calibri"/></font>` +
  `<font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>` +
  `</fonts>` +
  // Fondo verde de la marca en los títulos de la tabla: se ve igual en Excel, LibreOffice, Numbers y Google Sheets.
  `<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>` +
  `<fill><patternFill patternType="solid"><fgColor rgb="FF1E6652"/><bgColor indexed="64"/></patternFill></fill></fills>` +
  `<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>` +
  `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>` +
  `<cellXfs count="7">` +
  `<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>` +
  `<xf numFmtId="0" fontId="4" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center"/></xf>` +
  `<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>` +
  `<xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>` +
  `<xf numFmtId="1" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>` +
  `<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment vertical="center"/></xf>` +
  `<xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0" applyFont="1"/>` +
  `</cellXfs>` +
  `<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>` +
  `</styleSheet>`;

const REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";

export function tablaAXlsx(tabla: TablaExportar, encabezado: EncabezadoXlsx = { titulo: tabla.hoja, lineas: [] }): Buffer {
  const hoja = xml(tabla.hoja.replace(/[\\/?*[\]:]/g, " ").slice(0, 31) || "Hoja1");
  const titulos = titulosUnicos(tabla.columnas.map((c) => c.titulo));
  return crearZip([
    {
      nombre: "[Content_Types].xml",
      contenido:
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
        `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
        `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
        `<Default Extension="xml" ContentType="application/xml"/>` +
        `<Default Extension="png" ContentType="image/png"/>` +
        `<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>` +
        `<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>` +
        `<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>` +
        `<Override PartName="/xl/tables/table1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.table+xml"/>` +
        `<Override PartName="/xl/drawings/drawing1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>` +
        `</Types>`,
    },
    {
      nombre: "_rels/.rels",
      contenido:
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
        `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
        `<Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/>` +
        `</Relationships>`,
    },
    {
      nombre: "xl/workbook.xml",
      contenido:
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
        `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${REL}">` +
        `<sheets><sheet name="${hoja}" sheetId="1" r:id="rId1"/></sheets>` +
        `</workbook>`,
    },
    {
      nombre: "xl/_rels/workbook.xml.rels",
      contenido:
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
        `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
        `<Relationship Id="rId1" Type="${REL}/worksheet" Target="worksheets/sheet1.xml"/>` +
        `<Relationship Id="rId2" Type="${REL}/styles" Target="styles.xml"/>` +
        `</Relationships>`,
    },
    { nombre: "xl/styles.xml", contenido: ESTILOS },
    { nombre: "xl/worksheets/sheet1.xml", contenido: hojaXml(tabla, encabezado, titulos) },
    {
      nombre: "xl/worksheets/_rels/sheet1.xml.rels",
      contenido:
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
        `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
        `<Relationship Id="rId1" Type="${REL}/drawing" Target="../drawings/drawing1.xml"/>` +
        `<Relationship Id="rId2" Type="${REL}/table" Target="../tables/table1.xml"/>` +
        `</Relationships>`,
    },
    { nombre: "xl/tables/table1.xml", contenido: tablaParteXml(tabla, titulos) },
    { nombre: "xl/drawings/drawing1.xml", contenido: dibujoXml() },
    {
      nombre: "xl/drawings/_rels/drawing1.xml.rels",
      contenido:
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
        `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
        `<Relationship Id="rId1" Type="${REL}/image" Target="../media/logo.png"/>` +
        `</Relationships>`,
    },
    { nombre: "xl/media/logo.png", contenido: Buffer.from(LOGO_PNG_BASE64, "base64") },
  ]);
}
