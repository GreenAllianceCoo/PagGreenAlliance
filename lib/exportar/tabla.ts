/**
 * Tabla lista para exportar (pura, sin acceso a la base). La arma
 * lib/exportar/listas.ts y la convierten a archivo csv.ts y xlsx.ts.
 */
export type TipoColumna = "texto" | "numero" | "pesos" | "porcentaje" | "fecha";

export type ColumnaExportar = { titulo: string; tipo: TipoColumna };

/** Una celda: texto, número o vacía. Las fechas van como texto AAAA-MM-DD. */
export type Celda = string | number | null;

export type TablaExportar = {
  /** Nombre de la hoja de Excel (máx. 31 caracteres). */
  hoja: string;
  columnas: ColumnaExportar[];
  filas: Celda[][];
};

/**
 * Las hojas de cálculo ejecutan como fórmula un texto que empieza por = + - @
 * (o tab / retorno). Para que un nombre o una nota escrita por alguien no se
 * vuelva una fórmula al abrir el archivo, se le antepone un apóstrofo.
 */
export function textoSeguro(texto: string): string {
  return /^[=+\-@\t\r]/.test(texto) ? `'${texto}` : texto;
}
