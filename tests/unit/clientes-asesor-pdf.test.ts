/**
 * PDF «Clientes del asesor» (lib/clientesAsesorPdf.ts) sobre la plantilla de la cooperativa (lib/plantillaPdf.ts).
 */
import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { generarListadoClientesPdf, nombreArchivoListado, textoResumenClientes } from "@/lib/clientesAsesorPdf";

const COLUMNAS = [
  { titulo: "#", peso: 0.4 },
  { titulo: "Nombre", peso: 3 },
  { titulo: "Cédula", peso: 1.2 },
  { titulo: "Estado", peso: 1.5 },
];

const fila = (i: number) => [String(i + 1), `Asociado número ${i + 1} con un nombre bastante largo 😀`, "1.234.567.890", "Activo"];

describe("generarListadoClientesPdf", () => {
  it("genera un PDF válido aunque no haya clientes", async () => {
    const bytes = await generarListadoClientesPdf({ asesorNombre: "Ana Pérez", fechaTexto: "1 de diciembre de 2026", columnas: COLUMNAS, filas: [] });
    expect(Buffer.from(bytes.slice(0, 5)).toString("latin1")).toBe("%PDF-");
    expect((await PDFDocument.load(bytes)).getPageCount()).toBe(1);
  });

  it("parte en varias páginas cuando hay muchos clientes", async () => {
    const filas = Array.from({ length: 120 }, (_, i) => fila(i));
    const bytes = await generarListadoClientesPdf({ asesorNombre: "Ana Pérez", fechaTexto: "1 de diciembre de 2026", columnas: COLUMNAS, filas });
    const doc = await PDFDocument.load(bytes);
    expect(doc.getPageCount()).toBeGreaterThan(3);
    expect(doc.getPage(0).getWidth()).toBeGreaterThan(doc.getPage(0).getHeight()); // horizontal
  });
});

describe("ayudas", () => {
  it("nombre de archivo sin tildes ni símbolos", () => {
    expect(nombreArchivoListado("José Ñúñez / Pérez")).toBe("clientes-jose-nunez-perez.pdf");
    expect(nombreArchivoListado("😀")).toBe("clientes-asesor.pdf");
  });
  it("resumen en singular y plural", () => {
    expect(textoResumenClientes(1, 0)).toBe("1 asociado");
    expect(textoResumenClientes(12, 3)).toBe("12 asociados · 3 afiliaciones en trámite");
  });
});
