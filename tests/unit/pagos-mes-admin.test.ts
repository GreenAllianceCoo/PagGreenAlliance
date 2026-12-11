import { vi } from "vitest";
vi.mock("server-only", () => ({}));
import { describe, expect, it } from "vitest";
import { describirRegistro, camposCambiados } from "@/lib/admin/registroCambiosTexto";
import { lineasEncabezado, nombreArchivo, tablaPagos } from "@/lib/exportar/listasTabla";
import type { FilaAsociadoAdmin } from "@/lib/admin/asociados";
import { calcularPagoMes, formatearFechaConDia, type PagoMesAdmin } from "@/lib/pagosMes";
import { esquemaRegistrarPagoMes } from "@/lib/validaciones/pagosMes";

const asociado = (id: string, nombre: string): FilaAsociadoAdmin => ({
  id,
  nombre,
  cedula: "1234567890",
  grado: "PT",
  institucion: "Policía Nacional",
  activo: true,
  estadoProceso: null,
  estadoProcesoTexto: "Sin iniciar",
  fechaInicioEmbargo: null,
  asesorId: null,
  asesorNombre: "Laura",
});

const pago: PagoMesAdmin = {
  id: "p1",
  asociadoId: "a1",
  mes: "2026-12",
  montoRecibido: 1_000_000,
  descuentoBanco: 120_000,
  porcentajeCooperativa: 30,
  descuentoCooperativa: 264_000,
  valorAsociado: 616_000,
  fechaAviso: "2026-12-11",
  fechaEntrega: "2026-12-16",
  nota: null,
  registradoPor: "Admin Uno",
  corregidoPor: null,
};

describe("Excel de pagos del mes", () => {
  it("trae todos los valores y deja «Sin registrar» a quien no tiene pago", () => {
    const t = tablaPagos([{ asociado: asociado("a2", "Zoe"), pago: null }, { asociado: asociado("a1", "Ana"), pago }], "2026-12");
    expect(t.hoja).toBe("Pagos del mes");
    const col = (titulo: string) => t.columnas.findIndex((c) => c.titulo === titulo);
    // Columnas para filtrar, igual que la lista de asociados.
    for (const c of ["Institución", "Grado", "Activo", "Asesor"]) expect(col(c)).toBeGreaterThanOrEqual(0);
    expect(t.columnas[col("Para el asociado")].tipo).toBe("pesos");
    const [ana, zoe] = t.filas;
    expect(ana[0]).toBe("Ana");
    expect(ana[col("Mes")]).toBe("Diciembre de 2026");
    expect(ana[col("Valor recibido")]).toBe(1_000_000);
    expect(ana[col("Descuento banco")]).toBe(120_000);
    expect(ana[col("Descuento cooperativa")]).toBe(264_000);
    expect(ana[col("Para el asociado")]).toBe(616_000);
    expect(ana[col("Fecha de entrega")]).toBe("2026-12-16");
    expect(zoe[col("Estado del pago")]).toBe("Sin registrar");
    expect(zoe[col("Valor recibido")]).toBeNull();
  });

  it("nombra el archivo y el filtro con el mes", () => {
    expect(nombreArchivo("pagos", "2026-12", "2026-12-11", "xlsx")).toBe("pagos-2026-12-2026-12-11.xlsx");
    expect(lineasEncabezado("11 de diciembre de 2026", "Sebas", 3, { mes: "2026-12" })[1]).toBe("Filtros: Mes: Diciembre de 2026");
  });
});

describe("registro de cambios de pagos", () => {
  it("describe el alta, la corrección y el borrado", () => {
    const base = { tabla: "pagos_mes", registro_id: "a1 · 2026-12-01", etiqueta: "2026-12-01" };
    expect(describirRegistro({ ...base, operacion: "insert" })).toBe("Creó el pago de diciembre de 2026");
    expect(describirRegistro({ ...base, operacion: "update" })).toBe("Cambió el pago de diciembre de 2026");
    expect(describirRegistro({ ...base, operacion: "delete" })).toBe("Borró el pago de diciembre de 2026");
    const campos = camposCambiados({
      tabla: "pagos_mes",
      operacion: "update",
      antes: { monto_recibido: 1000000, valor_asociado: 616000 },
      despues: { monto_recibido: 1100000, valor_asociado: 686000 },
    });
    expect(campos.map((c) => c.campo)).toEqual(["Valor recibido", "Para el asociado"]);
    expect(campos[0].despues).toContain("1.100.000");
  });
});

describe("formulario «Pago del mes»", () => {
  const base = { asociadoId: "6f1c1b7e-1a2b-4c3d-8e9f-0a1b2c3d4e5f", mes: "2026-12", nota: "" };
  it("acepta «$ 1.000.000»", () => {
    const r = esquemaRegistrarPagoMes.safeParse({ ...base, monto: "$ 1.000.000" });
    expect(r.success && r.data.monto).toBe(1_000_000);
    expect(r.success && calcularPagoMes(r.data.monto).valorAsociado).toBe(616_000);
  });
  it("rechaza 120.000 o menos, decimales y meses inválidos", () => {
    expect(esquemaRegistrarPagoMes.safeParse({ ...base, monto: "120.000" }).success).toBe(false);
    expect(esquemaRegistrarPagoMes.safeParse({ ...base, monto: "500000,5" }).success).toBe(false);
    expect(esquemaRegistrarPagoMes.safeParse({ ...base, mes: "2026-13", monto: "500000" }).success).toBe(false);
  });
});

describe("fecha para el asociado", () => {
  it("dice el día de la semana", () => {
    expect(formatearFechaConDia("2026-12-16")).toBe("miércoles 16 de diciembre de 2026");
  });
});
