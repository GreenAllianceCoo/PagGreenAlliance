// P3 (código de seguimiento), P6 (fechas del proceso) y P7 (tendencia del asesor).
import { describe, expect, it, vi } from "vitest";
import {
  generarCodigoSeguimiento,
  normalizarCodigoSeguimiento,
  vistaSeguimiento,
} from "@/lib/afiliacion/seguimiento";
import { pasosConFechas, fechaPasoTexto, vistaProcesoEjecutivo, type FilaMiProceso } from "@/lib/procesoEjecutivo";
import { cambioVsAnterior, normalizarTendenciaAsesor, tasaAprobacion } from "@/lib/asesor/tendencia";
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined, set: () => {} }) }));
import { decodificarFlash } from "@/lib/afiliacion/flash";

describe("P3 · código de seguimiento", () => {
  it("genera GA-XXXX-XXXX sin letras confusas", () => {
    for (let i = 0; i < 200; i++) {
      const c = generarCodigoSeguimiento();
      expect(c).toMatch(/^GA-[2-9A-HJ-NP-TV-Z]{4}-[2-9A-HJ-NP-TV-Z]{4}$/);
      expect(c).not.toMatch(/[01ILOU]/);
    }
  });

  it("usa bytes de reemplazo si muchos se descartan", () => {
    const c = generarCodigoSeguimiento((n) => new Uint8Array(n).fill(250));
    expect(normalizarCodigoSeguimiento(c)).toBe(c);
  });

  it("normaliza lo que escribe la persona", () => {
    expect(normalizarCodigoSeguimiento("ga-7kq2-m9xd")).toBe("GA-7KQ2-M9XD");
    expect(normalizarCodigoSeguimiento(" 7KQ2 M9XD ")).toBe("GA-7KQ2-M9XD");
    expect(normalizarCodigoSeguimiento("GA7KQ2M9XD")).toBe("GA-7KQ2-M9XD");
    expect(normalizarCodigoSeguimiento("GA-7KQ2-M9X")).toBeNull();
    expect(normalizarCodigoSeguimiento("GA-OOOO-1111")).toBeNull();
    expect(normalizarCodigoSeguimiento("")).toBeNull();
  });

  it("solo muestra estado grueso y fechas", () => {
    const v = vistaSeguimiento("pendiente", "2026-12-10T15:00:00Z", null);
    expect(v.titulo).toMatch(/revisión/);
    expect(v.pasos.map((p) => p.estado)).toEqual(["hecho", "actual", "pendiente"]);
    expect(v.pasos[0].fecha).toBe("10 de diciembre de 2026");

    const a = vistaSeguimiento("aprobada", "2026-12-10T15:00:00Z", "2026-12-11T04:00:00Z");
    expect(a.tono).toBe("bien");
    // 04:00 UTC = 23:00 del 10 en Bogotá.
    expect(a.pasos[2].fecha).toBe("10 de diciembre de 2026");

    const r = vistaSeguimiento("rechazada", "2026-12-10T15:00:00Z", "fecha-rota");
    expect(r.tono).toBe("mal");
    expect(r.pasos[2].fecha).toBeUndefined();
  });

  it("lee la cookie nueva y la de antes de P3", () => {
    const nueva = Buffer.from(JSON.stringify({ c: "la***@gmail.com", s: "GA-7KQ2-M9XD" })).toString("base64url");
    expect(decodificarFlash(nueva)).toEqual({ correoEnmascarado: "la***@gmail.com", codigo: "GA-7KQ2-M9XD" });
    const sinCodigo = Buffer.from(JSON.stringify({ c: "la***@gmail.com", s: null })).toString("base64url");
    expect(decodificarFlash(sinCodigo)?.codigo).toBeNull();
    const vieja = Buffer.from("la***@gmail.com").toString("base64url");
    expect(decodificarFlash(vieja)).toEqual({ correoEnmascarado: "la***@gmail.com", codigo: null });
    expect(decodificarFlash("")).toBeNull();
  });
});

describe("P6 · fechas de la línea del proceso", () => {
  const fila: FilaMiProceso = {
    estado: "sentencia",
    fecha_inicio_embargo: null,
    fecha_fin_embargo: null,
    fecha_habilita_renovacion: null,
    conteo_activo: false,
    puede_pedir_retiro: false,
    puede_pedir_renovacion: false,
    retiro_pendiente: false,
    renovacion_pendiente: false,
  };

  it("pone fecha solo en pasos hechos o actual", () => {
    const pasos = vistaProcesoEjecutivo(fila, "2026-12-11").pasos;
    const con = pasosConFechas(pasos, [
      { estado: "reparto", fecha: "2026-03-02" },
      { estado: "sentencia", fecha: "2026-11-20" },
      { estado: "liquidacion", fecha: "2026-10-01" }, // lo devolvieron: no se muestra
      { estado: "inventado", fecha: "2026-10-01" },
    ]);
    expect(con.find((p) => p.clave === "reparto")?.fecha).toBe("2026-03-02");
    expect(con.find((p) => p.clave === "admitido")?.fecha).toBeUndefined();
    expect(con.find((p) => p.clave === "sentencia")?.fecha).toBe("2026-11-20");
    expect(con.find((p) => p.clave === "liquidacion")?.fecha).toBeUndefined();
  });

  it("sin historial deja los pasos igual", () => {
    const pasos = vistaProcesoEjecutivo(fila, "2026-12-11").pasos;
    expect(pasosConFechas(pasos, [])).toBe(pasos);
    expect(pasosConFechas(pasos, null)).toBe(pasos);
  });

  it("formatea la fecha corta con año", () => {
    expect(fechaPasoTexto("2026-03-02")).toMatch(/^2 mar 2026$/);
  });
});

describe("P7 · tendencia del asesor", () => {
  it("normaliza y ordena los meses", () => {
    const t = normalizarTendenciaAsesor([
      { mes: "2026-12-01", afiliaciones: 3, aprobadas: "2", operando: 1, desembolsos: 0 },
      { mes: "2026-11-01", afiliaciones: 1, aprobadas: 1, operando: 0, desembolsos: 2 },
      { mes: "malo" },
    ]);
    expect(t?.map((m) => m.mes)).toEqual(["2026-11", "2026-12"]);
    expect(t?.[1].aprobadas).toBe(2);
    expect(normalizarTendenciaAsesor(null)).toBeNull();
    expect(normalizarTendenciaAsesor([])).toBeNull();
  });

  it("calcula cambio y tasa de aprobación", () => {
    expect(cambioVsAnterior(5, 2)).toEqual({ texto: "+3", tono: "sube" });
    expect(cambioVsAnterior(1, 2)).toEqual({ texto: "−1", tono: "baja" });
    expect(cambioVsAnterior(2, 2).tono).toBe("igual");
    expect(tasaAprobacion([{ mes: "2026-12", afiliaciones: 4, aprobadas: 3, operando: 0, desembolsos: 0 }])).toBe(75);
    expect(tasaAprobacion([{ mes: "2026-12", afiliaciones: 0, aprobadas: 0, operando: 0, desembolsos: 0 }])).toBeNull();
  });
});
