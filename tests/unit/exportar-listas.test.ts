/**
 * Exportar listas del admin (plan aprobado 4-dic, función 2): CSV, XLSX,
 * tablas de cada lista, texto del registro y la ruta de descarga (Supabase simulado).
 */
import { inflateRawSync } from "node:zlib";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/servidor/registro", () => ({ registrar: vi.fn() }));
const exigirAdmin = vi.fn();
vi.mock("@/lib/admin/servidor", () => ({ exigirAdmin: () => exigirAdmin() }));
const cargarListaExportar = vi.fn();
vi.mock("@/lib/exportar/listas", () => ({ cargarListaExportar: (...a: unknown[]) => cargarListaExportar(...a) }));

import { NextRequest } from "next/server";
import { GET } from "@/app/admin/exportar/[lista]/route";
import { describirRegistro, camposCambiados } from "@/lib/admin/registroCambiosTexto";
import { tablaACsv } from "@/lib/exportar/csv";
import { fechaCelda, lineasEncabezado, nombreArchivo, ordenarPorNombre, tablaAfiliaciones, tablaCreditos, tablaReferidos } from "@/lib/exportar/listasTabla";
import { textoSeguro, type TablaExportar } from "@/lib/exportar/tabla";
import { crc32, letraColumna, tablaAXlsx, titulosUnicos } from "@/lib/exportar/xlsx";
import { LOGO_PNG_BASE64 } from "@/lib/exportar/logo";

const TABLA: TablaExportar = {
  hoja: "Créditos",
  columnas: [
    { titulo: "Asociado", tipo: "texto" },
    { titulo: "Monto", tipo: "pesos" },
    { titulo: "Tasa mensual", tipo: "porcentaje" },
  ],
  filas: [
    ["Ana Pérez", 1300000, 0.0508],
    ['=HYPERLINK("x")', null, 0.06],
    ["Juan; \"El Mono\"", 2000000.5, null],
  ],
};

/** Lee las entradas de un ZIP (solo lo que crearZip escribe). */
function leerZip(zip: Buffer): Record<string, string> {
  const salida: Record<string, string> = {};
  let i = 0;
  while (zip.readUInt32LE(i) === 0x04034b50) {
    const metodo = zip.readUInt16LE(i + 8);
    const tam = zip.readUInt32LE(i + 18);
    const largoNombre = zip.readUInt16LE(i + 26);
    const nombre = zip.subarray(i + 30, i + 30 + largoNombre).toString("utf8");
    const datos = zip.subarray(i + 30 + largoNombre, i + 30 + largoNombre + tam);
    salida[nombre] = (metodo === 8 ? inflateRawSync(datos) : datos).toString("utf8");
    i += 30 + largoNombre + tam;
  }
  return salida;
}

describe("textoSeguro", () => {
  it("neutraliza fórmulas", () => {
    expect(textoSeguro("=1+1")).toBe("'=1+1");
    expect(textoSeguro("+57 300")).toBe("'+57 300");
    expect(textoSeguro("-5")).toBe("'-5");
    expect(textoSeguro("@SUMA")).toBe("'@SUMA");
    expect(textoSeguro("Ana")).toBe("Ana");
  });
});

describe("tablaACsv", () => {
  const csv = tablaACsv(TABLA);
  it("lleva BOM, punto y coma y CRLF", () => {
    expect(csv.startsWith("﻿Asociado;Monto;Tasa mensual (%)\r\n")).toBe(true);
    expect(csv.endsWith("\r\n")).toBe(true);
  });
  it("números con coma decimal y la tasa como porcentaje", () => {
    expect(csv).toContain("Ana Pérez;1300000;5,08\r\n");
    expect(csv).toContain(";2000000,5;\r\n");
  });
  it("escapa comillas y separadores, y neutraliza fórmulas", () => {
    expect(csv).toContain('"Juan; ""El Mono"""');
    expect(csv).toContain("\"'=HYPERLINK(\"\"x\"\")\";;6");
  });
});

describe("tablaAXlsx", () => {
  it("crc32 conocido", () => {
    expect(crc32(Buffer.from("123456789"))).toBe(0xcbf43926);
  });
  it("letras de columna", () => {
    expect([0, 25, 26, 27, 701].map(letraColumna)).toEqual(["A", "Z", "AA", "AB", "ZZ"]);
  });
  it("arma un ZIP con las partes de un libro, el logo y una Tabla de Excel", () => {
    const partes = leerZip(tablaAXlsx(TABLA, { titulo: "Lista de créditos", lineas: ["Descargado el 9 de diciembre de 2026 · 3 filas", "Filtros: Estado: Aprobado"] }));
    expect(Object.keys(partes).sort()).toEqual(
      [
        "[Content_Types].xml", "_rels/.rels", "xl/_rels/workbook.xml.rels", "xl/styles.xml", "xl/workbook.xml",
        "xl/worksheets/sheet1.xml", "xl/worksheets/_rels/sheet1.xml.rels", "xl/tables/table1.xml",
        "xl/drawings/drawing1.xml", "xl/drawings/_rels/drawing1.xml.rels", "xl/media/logo.png",
      ].sort(),
    );
    const hoja = partes["xl/worksheets/sheet1.xml"];
    expect(partes["xl/workbook.xml"]).toContain('<sheet name="Créditos"');
    // Encabezado de marca: título y líneas.
    expect(hoja).toContain('<c r="B2" t="inlineStr" s="5"><is><t xml:space="preserve">Lista de créditos</t></is></c>');
    expect(hoja).toContain("Descargado el 9 de diciembre de 2026");
    expect(hoja).toContain("Filtros: Estado: Aprobado");
    // Títulos en la fila 6 y datos desde la 7.
    expect(hoja).toContain('<c r="A6" t="inlineStr" s="1"><is><t xml:space="preserve">Asociado</t></is></c>');
    expect(hoja).toContain('<c r="B7" s="2"><v>1300000</v></c>');
    expect(hoja).toContain('<c r="C7" s="3"><v>0.0508</v></c>');
    expect(hoja).toContain("'=HYPERLINK(&quot;x&quot;)");
    expect(hoja).toContain('<pane ySplit="6" topLeftCell="A7" activePane="bottomLeft" state="frozen"/>');
    expect(hoja).toContain('<tablePart r:id="rId2"/>');
    expect(hoja).toContain('<drawing r:id="rId1"/>');
    // La Tabla trae filtro y orden en cada columna.
    const t = partes["xl/tables/table1.xml"];
    expect(t).toContain('ref="A6:C9"');
    expect(t).toContain('<autoFilter ref="A6:C9"/>');
    expect(t).toContain('<tableColumn id="1" name="Asociado"/>');
    expect(t).toContain("TableStyleMedium7");
    expect(partes["[Content_Types].xml"]).toContain('Extension="png"');
    // Celda vacía: no se escribe.
    expect(hoja).not.toContain('r="B8"');
  });
  it("el logo es un PNG de verdad", () => {
    const zip = tablaAXlsx(TABLA);
    expect(zip.includes(Buffer.from("xl/media/logo.png"))).toBe(true);
    expect(LOGO_PNG_BASE64.startsWith("iVBORw0KGgo")).toBe(true); // firma PNG
  });
  it("una lista vacía también abre (la Tabla lleva una fila vacía)", () => {
    const partes = leerZip(tablaAXlsx({ ...TABLA, filas: [] }));
    expect(partes["xl/worksheets/sheet1.xml"]).toContain('<row r="6"');
    expect(partes["xl/tables/table1.xml"]).toContain('ref="A6:C7"');
  });
  it("títulos repetidos o vacíos se vuelven únicos (Excel lo exige en una Tabla)", () => {
    expect(titulosUnicos(["Fecha", "fecha", "", "Fecha"])).toEqual(["Fecha", "fecha 2", "Columna 3", "Fecha 3"]);
  });
  it("quita caracteres de control que romperían el XML", () => {
    const hoja = leerZip(tablaAXlsx({ ...TABLA, filas: [["a\u0001b<c>", 1, 0]] }))["xl/worksheets/sheet1.xml"];
    expect(hoja).toContain("ab&lt;c&gt;");
  });
});

describe("tablas de cada lista", () => {
  it("fechas en día de Colombia", () => {
    expect(fechaCelda("2026-12-05T03:00:00Z")).toBe("2026-12-04");
    expect(fechaCelda("2026-12-04")).toBe("2026-12-04");
    expect(fechaCelda(null)).toBeNull();
  });
  it("créditos", () => {
    const t = tablaCreditos([
      {
        nombre: "Ana", cedula: "123", telefono: "300", institucion: "policia", asesor: null, grado: "PT", estado: "aprobado", tipo_credito: "convenio", convenio: "AMB",
        monto_solicitado: "1300000", porcentaje_credito: 50, plazo_meses: 3, tasa_interes_mensual: 0.05, total_a_pagar: 1500000,
        fecha_solicitud: "2026-12-01T15:00:00Z", fecha_respuesta: null, fecha_desembolso: "2026-12-03", motivo_rechazo: null,
      },
    ]);
    expect(t.columnas).toHaveLength(18);
    expect(t.filas[0]).toEqual(["Ana", "123", "300", "Policía Nacional", "PT", "Sin asesor", "Aprobado", "Convenio", "AMB", 1300000, 50, 3, 0.05, 1500000, "2026-12-01", null, "2026-12-03", null]);
  });
  it("afiliaciones con el nombre de la institución", () => {
    const t = tablaAfiliaciones([{ nombre: "Ana", cedula: "1", grado: "PT", institucion: "policia", asesor: "Laura Gómez", estado: "pendiente", created_at: "2026-12-04T12:00:00Z" }]);
    expect(t.columnas.map((c) => c.titulo)).toEqual(["Nombre", "Cédula", "Institución", "Grado", "Asesor", "Estado", "Fecha de solicitud"]);
    expect(t.filas[0][4]).toBe("Laura Gómez");
    expect(t.filas[0][5]).toBe("Pendiente");
    expect(t.filas[0][2]).not.toBe("policia");
  });
  it("todas las listas salen ordenadas por nombre (tildes y mayúsculas como en español)", () => {
    expect(ordenarPorNombre([["Óscar"], ["ana"], [null], ["Beto"], ["Álvaro"]]).map((f) => f[0])).toEqual(["Álvaro", "ana", "Beto", "Óscar", null]);
    const t = tablaAfiliaciones([
      { nombre: "Zoe", cedula: "1", grado: "PT", institucion: null, estado: "pendiente", created_at: "2026-12-04T12:00:00Z" },
      { nombre: "Ana", cedula: "2", grado: "PT", institucion: null, estado: "pendiente", created_at: "2026-12-04T12:00:00Z" },
    ]);
    expect(t.filas.map((f) => f[0])).toEqual(["Ana", "Zoe"]);
    expect(t.filas[0][2]).toBe("Sin institución");
  });
  it("encabezado del Excel: quién, cuándo, filas y filtros", () => {
    expect(lineasEncabezado("9 de diciembre de 2026", "Laura Gómez", 12, { estado: "aprobado" })).toEqual([
      "Descargado el 9 de diciembre de 2026 por Laura Gómez · 12 filas",
      "Filtros: Estado: Aprobado",
      "Cooperativa Green Alliance · uso interno, contiene datos personales",
    ]);
    expect(lineasEncabezado("9 de diciembre de 2026", null, 1, {})[1]).toBe("Sin filtros");
  });
  it("referidos", () => {
    const t = tablaReferidos([
      { asociadoId: "x", nombre: "Ana", cedula: "1", codigo: "ANA", personalizado: true, validos: 5, enProceso: 1, bonoEstado: "pagado", bonoMonto: 500000, formaPago: "Nequi", nota: null, alcanzadoAt: null, pagadoAt: null },
    ]);
    expect(t.filas[0].slice(0, 7)).toEqual(["Ana", "1", "ANA", 5, 1, "Pagado", 500000]);
  });
  it("nombre del archivo sin tildes ni espacios", () => {
    expect(nombreArchivo("creditos", "aprobado", "2026-12-04", "xlsx")).toBe("creditos-aprobado-2026-12-04.xlsx");
    expect(nombreArchivo("referidos", null, "2026-12-04", "csv")).toBe("referidos-2026-12-04.csv");
  });
});

describe("registro de la descarga", () => {
  it("se describe en lenguaje claro con sus filtros", () => {
    const fila = { tabla: "exportaciones", operacion: "export", registro_id: "creditos", etiqueta: "xlsx", antes: null, despues: { filas: 12, filtros: { estado: "aprobado" } } };
    expect(describirRegistro(fila)).toBe("Descargó la lista de créditos en Excel (12 filas)");
    expect(camposCambiados(fila)).toEqual([{ campo: "Estado", antes: null, despues: "aprobado" }]);
    expect(describirRegistro({ ...fila, etiqueta: "csv", despues: { filas: 1, filtros: {} } })).toBe("Descargó la lista de créditos en CSV (1 fila)");
  });
});

describe("GET /admin/exportar/[lista]", () => {
  const rpc = vi.fn();
  beforeEach(() => {
    rpc.mockReset();
    exigirAdmin.mockReset();
    cargarListaExportar.mockReset();
    exigirAdmin.mockResolvedValue({ supabase: { rpc }, userId: "u", nombre: "Admin" });
    cargarListaExportar.mockResolvedValue({ ok: true, tabla: TABLA, filtros: { estado: "aprobado" }, detalle: "aprobado" });
  });
  const pedir = (lista: string, query = "") =>
    GET(new NextRequest(`http://localhost/admin/exportar/${lista}${query}`), { params: Promise.resolve({ lista }) });

  it("registra la descarga y entrega el Excel", async () => {
    rpc.mockResolvedValue({ error: null });
    const r = await pedir("creditos", "?formato=xlsx&estado=aprobado");
    expect(r.status).toBe(200);
    expect(r.headers.get("content-type")).toContain("spreadsheetml");
    expect(r.headers.get("content-disposition")).toMatch(/attachment; filename="creditos-aprobado-\d{4}-\d{2}-\d{2}\.xlsx"/);
    expect(r.headers.get("cache-control")).toContain("no-store");
    expect(cargarListaExportar).toHaveBeenCalledWith(expect.anything(), "creditos", { q: undefined, estado: "aprobado" });
    expect(rpc).toHaveBeenCalledWith("admin_registrar_exportacion", { p_lista: "creditos", p_formato: "xlsx", p_filas: 3, p_filtros: { estado: "aprobado" } });
    const bytes = Buffer.from(await r.arrayBuffer());
    expect(bytes.readUInt32LE(0)).toBe(0x04034b50);
  });
  it("entrega CSV", async () => {
    rpc.mockResolvedValue({ error: null });
    const r = await pedir("creditos", "?formato=csv");
    expect(r.headers.get("content-type")).toContain("text/csv");
    expect(await r.text()).toContain("Asociado;Monto");
  });
  it("si no se puede registrar, no hay archivo", async () => {
    rpc.mockResolvedValue({ error: { code: "PGRST202", message: "no existe" } });
    const r = await pedir("asociados");
    expect(r.status).toBe(503);
    expect(r.headers.get("content-disposition")).toBeNull();
  });
  it("lista desconocida = 404 sin cargar nada", async () => {
    const r = await pedir("perfiles");
    expect(r.status).toBe(404);
    expect(cargarListaExportar).not.toHaveBeenCalled();
    expect(rpc).not.toHaveBeenCalled();
  });
  it("si la carga falla = 500 y no se registra", async () => {
    cargarListaExportar.mockResolvedValue({ ok: false });
    const r = await pedir("referidos");
    expect(r.status).toBe(500);
    expect(rpc).not.toHaveBeenCalled();
  });
  it("sin ser admin no llega a cargar (exigirAdmin redirige)", async () => {
    exigirAdmin.mockRejectedValue(new Error("REDIRECT /cuenta"));
    await expect(pedir("asociados")).rejects.toThrow("REDIRECT");
    expect(cargarListaExportar).not.toHaveBeenCalled();
  });
});
