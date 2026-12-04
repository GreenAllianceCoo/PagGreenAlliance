import { textoSeguro, type Celda, type TablaExportar } from "./tabla";

/**
 * CSV que Excel en español (Colombia) abre bien con doble clic: separador
 * punto y coma, BOM UTF-8 para las tildes y la ñ, y saltos de línea CRLF.
 * Los números van sin separador de miles y con coma decimal.
 */
const SEPARADOR = ";";

function celdaCsv(valor: Celda): string {
  if (valor === null || valor === undefined) return "";
  if (typeof valor === "number") return Number.isFinite(valor) ? String(valor).replace(".", ",") : "";
  const texto = textoSeguro(valor);
  return /[";\r\n]/.test(texto) ? `"${texto.replace(/"/g, '""')}"` : texto;
}

/**
 * El CSV no tiene formatos: la tasa (fracción, 0,0508) se escribe como
 * porcentaje (5,08) y el encabezado lo dice («Tasa mensual (%)»).
 */
export function tablaACsv(tabla: TablaExportar): string {
  const esPorcentaje = tabla.columnas.map((c) => c.tipo === "porcentaje");
  const encabezado = tabla.columnas.map((c, i) => celdaCsv(esPorcentaje[i] ? `${c.titulo} (%)` : c.titulo));
  const filas = tabla.filas.map((f) =>
    f.map((v, i) => celdaCsv(esPorcentaje[i] && typeof v === "number" ? Math.round(v * 10_000) / 100 : v)),
  );
  const lineas = [encabezado, ...filas];
  return `﻿${lineas.map((l) => l.join(SEPARADOR)).join("\r\n")}\r\n`;
}
