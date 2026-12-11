import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import {
  avanceMeta,
  cargarEmbudo,
  cargarMetas,
  cargarRanking,
  leerEnteroPesos,
  normalizarEmbudo,
  normalizarMetas,
  normalizarRanking,
  totalEmbudo,
} from "@/lib/admin/tableroExtra";
import { EmbudoAfiliacion, RankingAsesoresMes } from "@/components/admin/EmbudoYRanking";

vi.mock("@/app/admin/actions-metas", () => ({ guardarMetaMes: async () => ({}) }));

describe("D7: embudo de afiliación", () => {
  const meses = normalizarEmbudo([
    { mes: "2026-11", pendiente: 0, contactado: 1, aprobada: 8, rechazada: 1 },
    { mes: "2026-12", pendiente: "5", contactado: 0, aprobada: 12, rechazada: 3 },
    { mes: "x" },
  ]);
  it("normaliza y suma", () => {
    expect(meses).toHaveLength(2);
    expect(totalEmbudo(meses![1])).toBe(20);
    expect(normalizarEmbudo(null)).toBeNull();
  });
  it("dice en palabras cómo va el mes en curso y dibuja una barra por mes", () => {
    const h = renderToStaticMarkup(createElement(EmbudoAfiliacion, { meses }));
    expect(h).toContain("5 esperando revisión, 0 contactadas, 12 aprobadas y 3 rechazadas");
    expect(h).toContain('aria-label="diciembre de 2026: 20 solicitudes.');
    expect(h).toContain('href="/admin/afiliaciones"');
  });
  it("loader", async () => {
    const rpc = vi.fn(async () => ({ data: [], error: null }));
    await cargarEmbudo({ rpc } as never);
    expect(rpc).toHaveBeenCalledWith("admin_embudo_afiliacion", { p_meses: 6 });
    expect(await cargarEmbudo({ rpc: async () => ({ data: null, error: {} }) } as never)).toBeNull();
  });
});

describe("D9: metas del mes", () => {
  it("normaliza (meta vacía = null)", () => {
    const m = normalizarMetas({ mes: "2026-12", dia: 11, dias_mes: 31, meta_asociados: 30, meta_desembolsos: null, asociados: 18, desembolsado: "2000000" });
    expect(m).toMatchObject({ metaAsociados: 30, metaDesembolsos: null, asociados: 18, desembolsado: 2000000, dia: 11, diasMes: 31 });
    expect(normalizarMetas({ mes: "dic" })).toBeNull();
  });
  it("compara con el ritmo esperado del día", () => {
    expect(avanceMeta(18, 30, 11, 31).estado).toBe("adelante"); // 60 % vs 35 %
    expect(avanceMeta(5, 30, 15, 30).estado).toBe("atras"); // 17 % vs 50 %
    expect(avanceMeta(15, 30, 15, 30).estado).toBe("en_ritmo");
    expect(avanceMeta(31, 30, 2, 30).estado).toBe("cumplida");
  });
  it("lee pesos escritos con puntos o signo", () => {
    expect(leerEnteroPesos("$ 50.000.000")).toBe(50_000_000);
    expect(leerEnteroPesos("30")).toBe(30);
    expect(leerEnteroPesos("")).toBeNull();
    expect(leerEnteroPesos("12,5")).toBe(125);
    expect(Number.isNaN(leerEnteroPesos("abc"))).toBe(true);
  });
  it("loader", async () => {
    const rpc = vi.fn(async () => ({ data: null, error: { message: "no existe" } }));
    expect(await cargarMetas({ rpc } as never)).toBeNull();
    expect(rpc).toHaveBeenCalledWith("admin_metas_mes");
  });
  it("muestra la barra con meta y el aviso de ritmo", async () => {
    const { MetasMes } = await import("@/components/admin/MetasMes");
    const metas = normalizarMetas({ mes: "2026-12", dia: 11, dias_mes: 31, meta_asociados: 30, meta_desembolsos: 50000000, asociados: 18, desembolsado: 10000000 });
    const h = renderToStaticMarkup(createElement(MetasMes, { metas, puedeEditar: true }));
    expect(h).toContain("Metas de diciembre");
    expect(h).toContain("Vas adelante");
    expect(h).toContain("Vas atrasado"); // 20 % de desembolsos vs 35 % esperado
    expect(h).toContain("Cambiar metas");
    const lectura = renderToStaticMarkup(createElement(MetasMes, { metas: { ...metas!, metaAsociados: null, metaDesembolsos: null }, puedeEditar: false }));
    expect(lectura).toContain("El administrador no ha puesto metas");
    expect(lectura).not.toContain("Poner metas");
  });
});

describe("D10: ranking de asesores", () => {
  const ranking = normalizarRanking({
    mes: "2026-12",
    asesores: [
      { asesor_id: "a", nombre: "Ana", asociados_nuevos: 6, creditos: 2, monto_desembolsado: 4000000 },
      { asesor_id: "b", nombre: "", asociados_nuevos: 1, creditos: 0, monto_desembolsado: 0 },
      { nombre: "sin id" },
    ],
  });
  it("normaliza", () => {
    expect(ranking?.asesores).toHaveLength(2);
    expect(ranking?.asesores[1].nombre).toBe("Sin nombre");
  });
  it("lista en orden con asociados, créditos y monto", () => {
    const h = renderToStaticMarkup(createElement(RankingAsesoresMes, { ranking }));
    expect(h).toContain("Asesores de diciembre");
    expect(h).toContain("6 asociados");
    expect(h).toContain("2 créditos · $ 4.000.000");
    expect(h.indexOf("Ana")).toBeLessThan(h.indexOf("Sin nombre"));
    const vacio = renderToStaticMarkup(createElement(RankingAsesoresMes, { ranking: { mes: "2026-12", asesores: [] } }));
    expect(vacio).toContain("todavía no hay asociados nuevos");
  });
  it("loader", async () => {
    const rpc = vi.fn(async () => ({ data: { mes: "2026-12", asesores: [] }, error: null }));
    expect(await cargarRanking({ rpc } as never)).toEqual({ mes: "2026-12", asesores: [] });
  });
});
