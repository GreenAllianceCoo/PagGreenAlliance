import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import {
  enlaceAsociados,
  filtrarPorGradoYProceso,
  hayFiltrosAsociados,
  leerFiltrosAsociados,
  textoFiltrosAsociados,
} from "@/lib/admin/filtrosAsociados";
import { cargarResumenPagos, normalizarResumenPagos, promedioPorPago, type ResumenPagos } from "@/lib/admin/pagosResumen";
import { ResumenAdmin } from "@/components/admin/ResumenAdmin";
import type { MetricasAdmin } from "@/lib/admin/metricas";

// El Resumen incluye el formulario de metas (Server Action con server-only).
vi.mock("@/app/admin/actions-metas", () => ({ guardarMetaMes: async () => ({}) }));

describe("D11: filtros de Asociados desde el Resumen", () => {
  const filas = [
    { grado: "PT", estadoProceso: "operando" as const, activo: true },
    { grado: "PT", estadoProceso: null, activo: true },
    { grado: "PT", estadoProceso: "operando" as const, activo: false },
    { grado: null, estadoProceso: "reparto" as const, activo: true },
  ];
  it("lee y valida grado y proceso", () => {
    expect(leerFiltrosAsociados({ grado: "PT", proceso: "operando" })).toEqual({ grado: "PT", proceso: "operando" });
    expect(leerFiltrosAsociados({ grado: "'; drop", proceso: "inventado" })).toEqual({ grado: null, proceso: null });
    expect(leerFiltrosAsociados({ grado: "sin_grado", proceso: "sin_proceso" })).toEqual({ grado: "sin_grado", proceso: "sin_proceso" });
    expect(hayFiltrosAsociados({ grado: null, proceso: null })).toBe(false);
  });
  it("filtra solo activos, igual que las cifras del Resumen", () => {
    expect(filtrarPorGradoYProceso(filas, { grado: "PT", proceso: null })).toHaveLength(2);
    expect(filtrarPorGradoYProceso(filas, { grado: null, proceso: "operando" })).toHaveLength(1);
    expect(filtrarPorGradoYProceso(filas, { grado: null, proceso: "sin_proceso" })).toHaveLength(1);
    expect(filtrarPorGradoYProceso(filas, { grado: "sin_grado", proceso: null })).toHaveLength(1);
    // Sin filtros no toca la lista (también los inactivos).
    expect(filtrarPorGradoYProceso(filas, { grado: null, proceso: null })).toHaveLength(4);
  });
  it("textos y enlaces", () => {
    expect(textoFiltrosAsociados({ grado: "PT", proceso: "operando" })).toBe("Grado PT · Proceso: Operando");
    expect(enlaceAsociados({ grado: "PT" })).toBe("/admin/asociados?grado=PT");
    expect(enlaceAsociados({ proceso: "sin_proceso" })).toBe("/admin/asociados?proceso=sin_proceso");
  });
});

describe("D6: pagos del mes en el Resumen", () => {
  const crudo = {
    meses: [
      { mes: "2026-11", pagos: 2, recibido: "1000000", entregado: 600000, cooperativa: 200000 },
      { mes: "2026-12", pagos: 3, recibido: 1500000, entregado: 900000, cooperativa: 300000 },
      { mes: "raro" },
    ],
    operando: 5,
    con_pago_mes: 3,
    por_entregar: { conteo: 2, monto: 600000 },
  };
  it("normaliza la RPC", () => {
    const r = normalizarResumenPagos(crudo);
    expect(r?.meses).toHaveLength(2);
    expect(r?.meses[0].recibido).toBe(1000000);
    expect(r?.conPagoMes).toBe(3);
    expect(r?.porEntregar).toEqual({ conteo: 2, monto: 600000 });
    expect(normalizarResumenPagos(null)).toBeNull();
    expect(normalizarResumenPagos({ meses: "x" })).toBeNull();
    expect(promedioPorPago({ pagos: 3, entregado: 900000 })).toBe(300000);
    expect(promedioPorPago({ pagos: 0, entregado: 0 })).toBeNull();
  });
  it("el loader pide 12 meses y devuelve null si falta la migración", async () => {
    const rpc = vi.fn(async () => ({ data: crudo, error: null }));
    expect(await cargarResumenPagos({ rpc } as never)).not.toBeNull();
    expect(rpc).toHaveBeenCalledWith("admin_pagos_resumen", { p_meses: 12 });
    expect(await cargarResumenPagos({ rpc: async () => ({ data: null, error: { message: "x" } }) } as never)).toBeNull();
  });

  const metricas: MetricasAdmin = {
    asociadosActivos: 5,
    asociadosPorGrado: { PT: 3, CT: 2 },
    asociadosPorInstitucion: { policia: 5 },
    afiliacionesPendientes: 0,
    creditosPendientes: 0,
    montoSolicitadoMes: 0,
    montoAprobadoMes: 0,
    inscritosSorteoMes: 0,
    porEstadoProceso: { operando: 3, sin_proceso: 2 },
    desembolsosMes: { conteo: 0, monto: 0 },
  };
  const html = (pagos: ResumenPagos | null, soloLectura = false) =>
    renderToStaticMarkup(createElement(ResumenAdmin, { metricas, tendencias: null, pagos, alertasPendientes: 0, soloLectura }));

  it("el admin ve el cuadro de pagos con avance y lo entregado", () => {
    const h = html(normalizarResumenPagos(crudo));
    expect(h).toContain("Pagos del mes · diciembre de 2026");
    expect(h).toContain("$ 900.000");
    expect(h).toContain("Faltan 2");
    expect(h).toContain("3 de 5 asociados en Operando ya tienen pago este mes");
    expect(h).toContain('href="/admin/pagos"');
  });
  it("la secretaría no ve los pagos; sin migración tampoco sale el cuadro", () => {
    expect(html(normalizarResumenPagos(crudo), true)).not.toContain("Pagos del mes ·");
    expect(html(null)).not.toContain("Pagos del mes ·");
  });
  it("grados y procesos llevan a la lista filtrada", () => {
    const h = html(null);
    expect(h).toContain('href="/admin/asociados?grado=PT"');
    expect(h).toContain('href="/admin/asociados?proceso=operando"');
    expect(h).toContain('href="/admin/asociados?proceso=sin_proceso"');
  });
});
