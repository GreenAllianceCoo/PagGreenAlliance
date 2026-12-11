import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import {
  buscarMes,
  cargarTendencias,
  cargarTendenciasSemanas,
  mesDeSemana,
  normalizarSemanas,
  semanaCorta,
  semanaLarga,
  conversionAfiliacion,
  mesAnterior,
  mesCorto,
  mesLargo,
  mesTitulo,
  normalizarTendencias,
  pesosCorto,
  porcentaje,
  recortarPeriodo,
  topeEje,
  variacion,
  type MesTendencia,
} from "@/lib/admin/tendencias";
import { ResumenAdmin } from "@/components/admin/ResumenAdmin";
import type { MetricasAdmin } from "@/lib/admin/metricas";

// El Resumen incluye el formulario de metas (Server Action con server-only).
vi.mock("@/app/admin/actions-metas", () => ({ guardarMetaMes: async () => ({}) }));

describe("tendencias del Resumen: datos", () => {
  it("normaliza el arreglo de la RPC y descarta filas raras", () => {
    const t = normalizarTendencias([
      { mes: "2026-11", afiliaciones: 3, nuevos_asociados: "2", monto_solicitado: "1500000", monto_aprobado: 700000, monto_desembolsado: null },
      { mes: "noviembre", afiliaciones: 1 },
      null,
      [1, 2],
    ]);
    expect(t).toEqual([
      { mes: "2026-11", afiliaciones: 3, nuevosAsociados: 2, montoSolicitado: 1500000, montoAprobado: 700000, montoDesembolsado: 0 },
    ]);
  });
  it("algo que no es arreglo => null", () => {
    expect(normalizarTendencias(null)).toBeNull();
    expect(normalizarTendencias({ mes: "2026-11" })).toBeNull();
  });
  it("el loader pide 12 meses y devuelve null si la RPC falla (p. ej. falta la migración)", async () => {
    const rpc = vi.fn(async () => ({ data: [{ mes: "2026-12" }], error: null }));
    expect(await cargarTendencias({ rpc } as never)).toHaveLength(1);
    expect(rpc).toHaveBeenCalledWith("admin_tendencias_resumen", { p_meses: 12 });
    const falla = { rpc: async () => ({ data: null, error: { message: "no existe" } }) } as never;
    expect(await cargarTendencias(falla)).toBeNull();
  });
  it("nombres de mes en español", () => {
    expect(mesCorto("2026-09")).toBe("sept");
    expect(mesLargo("2026-01")).toBe("enero de 2026");
    expect(mesTitulo("2026-08")).toBe("Agosto de 2026");
    expect(mesCorto("raro")).toBe("raro");
  });
  it("pesos en corto para el eje", () => {
    expect(pesosCorto(0)).toBe("$ 0");
    expect(pesosCorto(850_000)).toBe("$ 850 mil");
    expect(pesosCorto(1_250_000)).toBe("$ 1,3 M");
    expect(pesosCorto(25_000_000)).toBe("$ 25 M");
    expect(pesosCorto(150_000_000)).toBe("$ 150 M");
  });
  it("el tope del eje es redondo y nunca menor que el máximo", () => {
    expect(topeEje(0)).toBe(1);
    expect(topeEje(3)).toBe(5);
    expect(topeEje(12)).toBe(20);
    expect(topeEje(2_300_000)).toBe(2_500_000);
    expect(topeEje(7_000_000)).toBe(10_000_000);
    for (const n of [1, 9, 11, 99, 101, 4_999, 123_456]) expect(topeEje(n)).toBeGreaterThanOrEqual(n);
  });
});

const metricas: MetricasAdmin = {
  asociadosActivos: 0,
  asociadosPorGrado: {},
  asociadosPorInstitucion: {},
  afiliacionesPendientes: 0,
  creditosPendientes: 0,
  montoSolicitadoMes: 0,
  montoAprobadoMes: 0,
  inscritosSorteoMes: 0,
  porEstadoProceso: {},
  desembolsosMes: { conteo: 0, monto: 0 },
};

const meses: MesTendencia[] = Array.from({ length: 12 }, (_, i) => ({
  mes: `2026-${String(i + 1).padStart(2, "0")}`,
  afiliaciones: i,
  nuevosAsociados: Math.floor(i / 2),
  montoSolicitado: i * 1_000_000,
  montoAprobado: i * 800_000,
  montoDesembolsado: i * 500_000,
}));

const html = (tendencias: MesTendencia[] | null, semanas: MesTendencia[] | null = null) =>
  renderToStaticMarkup(createElement(ResumenAdmin, { metricas, tendencias, semanas, alertasPendientes: 0 }));

describe("tendencias del Resumen: gráficas", () => {
  it("dibuja las dos gráficas con leyenda, ayuda por mes y tabla", () => {
    const h = html(meses);
    expect(h).toContain("Créditos · últimos 12 meses");
    expect(h).toContain("Afiliaciones · últimos 12 meses");
    expect(h).toContain("Desembolsado");
    expect(h).toContain("Asociados nuevos");
    expect(h).toContain("Ver las cifras en tabla (por mes)");
    // Ayuda accesible por mes con todas las series (y el «Aprobado» que solo va en la ayuda).
    expect(h).toContain('aria-label="diciembre de 2026: Solicitado $ 11.000.000, Desembolsado $ 5.500.000, Aprobado $ 8.800.000"');
    // Este mes (el último): total desembolsado.
    expect(h).toMatch(/Este mes: <strong[^>]*>\$ 5\.500\.000<\/strong> desembolsado/);
  });
  it("las barras se miden en px (Safari viejo) y la más alta no pasa del área", () => {
    const alturas = [...html(meses).matchAll(/height:(\d+)px/g)].map((m) => Number(m[1]));
    expect(alturas.length).toBeGreaterThan(0);
    expect(Math.max(...alturas)).toBeLessThanOrEqual(176);
    expect(html(meses)).not.toMatch(/height:\d+%/);
  });
  it("si no cargan, el resto del Resumen sigue y dice que faltan las gráficas", () => {
    const h = html(null);
    expect(h).toContain("No pudimos cargar las gráficas");
    expect(h).toContain("Resumen de clientes");
  });
});

describe("tablero interactivo: comparaciones", () => {
  it("mes anterior y mismo mes del año pasado cruzan el cambio de año", () => {
    expect(mesAnterior("2026-01")).toBe("2025-12");
    expect(mesAnterior("2026-12", 12)).toBe("2025-12");
    expect(mesAnterior("2026-03", 3)).toBe("2025-12");
    expect(mesAnterior("raro")).toBeNull();
  });
  it("variación con porcentaje solo si el anterior no es cero", () => {
    expect(variacion(15, 12)).toEqual({ diferencia: 3, relativa: 0.25 });
    expect(variacion(4, 0)).toEqual({ diferencia: 4, relativa: null });
    expect(variacion(null, 3)).toBeNull();
    expect(variacion(3, undefined)).toBeNull();
  });
  it("conversión = nuevos ÷ solicitudes; sin solicitudes no hay conversión", () => {
    expect(conversionAfiliacion({ afiliaciones: 4, nuevosAsociados: 3 })).toBe(0.75);
    expect(conversionAfiliacion({ afiliaciones: 0, nuevosAsociados: 2 })).toBeNull();
    expect(porcentaje(0.754)).toBe("75 %");
  });
  it("el periodo recorta desde el mes en curso hacia atrás", () => {
    expect(recortarPeriodo(meses, 3).map((m) => m.mes)).toEqual(["2026-10", "2026-11", "2026-12"]);
    expect(recortarPeriodo(meses, 24)).toHaveLength(12);
    expect(buscarMes(meses, "2026-05")?.afiliaciones).toBe(4);
    expect(buscarMes(meses, "2030-01")).toBeNull();
  });
});

describe("tablero interactivo: lo que se ve", () => {
  it("selector de periodo, tarjetas con cambio vs el mes anterior y detalle del mes", () => {
    const h = html(meses);
    for (const p of ["3 meses", "6 meses", "12 meses"]) expect(h).toContain(p);
    // Con 12 meses cargados no se ofrece «24 meses».
    expect(h).not.toContain("24 meses");
    expect(h).toContain("Conversión de afiliación");
    // Diciembre (11 solicitudes) vs noviembre (10): ▲ 1 (+10 %).
    expect(h).toContain("▲ 1 (+10 %)");
    expect(h).toContain("Detalle de diciembre de 2026");
    expect(h).toContain("Mismo mes del año pasado");
    // Los meses se eligen con botones accesibles; el mes en curso empieza elegido.
    expect(h).toMatch(/<button[^>]*aria-pressed="true"[^>]*aria-label="diciembre de 2026/);
    // La leyenda prende y apaga series.
    expect(h).toMatch(/<button[^>]*aria-pressed="true"[^>]*>.*?Desembolsado<\/button>/);
  });
  it("con 24 meses ofrece el periodo de 24 y compara con el año pasado", () => {
    const largos: MesTendencia[] = Array.from({ length: 24 }, (_, i) => ({
      mes: `${2025 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, "0")}`,
      afiliaciones: 10,
      nuevosAsociados: i < 12 ? 4 : 8,
      montoSolicitado: 0,
      montoAprobado: 0,
      montoDesembolsado: 0,
    }));
    const h = html(largos);
    expect(h).toContain("24 meses");
    // Asociados nuevos dic-2026 (8) vs dic-2025 (4): ▲ 4 (+100 %).
    expect(h).toContain("▲ 4 (+100 %)");
  });
});

describe("vista de 3 meses por semanas", () => {
  it("normaliza la RPC semanal y nombra las semanas", async () => {
    expect(normalizarSemanas([{ semana: "2026-11-30", afiliaciones: 2, nuevos_asociados: "1" }, { semana: "2026-11" }])).toEqual([
      { mes: "2026-11-30", afiliaciones: 2, nuevosAsociados: 1, montoSolicitado: 0, montoAprobado: 0, montoDesembolsado: 0 },
    ]);
    expect(normalizarSemanas(null)).toBeNull();
    expect(semanaCorta("2026-11-30")).toBe("30 nov");
    expect(semanaLarga("2026-12-07")).toBe("semana del 7 de diciembre de 2026");
    expect(mesDeSemana("2026-11-30")).toBe("2026-11");
    const rpc = vi.fn(async () => ({ data: [], error: null }));
    await cargarTendenciasSemanas({ rpc } as never);
    expect(rpc).toHaveBeenCalledWith("admin_tendencias_semanas", { p_semanas: 14 });
    expect(await cargarTendenciasSemanas({ rpc: async () => ({ data: null, error: { message: "no existe" } }) } as never)).toBeNull();
  });
  it("la tabla es una sola, con botón, y ya no hay un «Ver tabla» por gráfica", () => {
    const h = html(meses);
    expect(h).not.toContain("<details");
    expect(h.match(/Ver las cifras en tabla/g)).toHaveLength(1);
    expect(h).toMatch(/<button[^>]*aria-expanded="false"[^>]*aria-controls="tabla-cifras"/);
  });
});
