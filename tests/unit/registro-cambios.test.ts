/**
 * Registro de cambios (plan aprobado 4-dic, función 1): texto de cada fila,
 * filtros de la URL y la carga desde la RPC (Supabase simulado).
 */
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/servidor/registro", () => ({ registrar: vi.fn() }));

import { cargarRegistroCambios } from "@/lib/admin/registroCambios";
import {
  camposCambiados,
  describirRegistro,
  formatearValor,
  vistaRegistroCambio,
  type FilaRegistroCambio,
} from "@/lib/admin/registroCambiosTexto";
import { esquemaFiltrosRegistro, FILAS_REGISTRO } from "@/lib/validaciones/registroCambios";

const UUID = "5ec7e7a2-1b9d-4c0e-8a3f-6d2b7c9e4f10";

function fila(parcial: Partial<FilaRegistroCambio>): FilaRegistroCambio {
  return {
    id: 1,
    cuando: "2026-12-04T15:15:00Z",
    tabla: "convenios",
    registro_id: UUID,
    etiqueta: "AMB Móvil",
    operacion: "update",
    actor_id: UUID,
    actor_nombre: "Ana Admin",
    actor_rol: "admin",
    antes: null,
    despues: null,
    total: 1,
    ...parcial,
  };
}

describe("formatearValor", () => {
  it("sí/no, pesos, tasa, plazo y listas", () => {
    expect(formatearValor("activo", true)).toBe("Sí");
    expect(formatearValor("visible", false)).toBe("No");
    expect(formatearValor("capacidad_maxima", 1300000)).toBe("$ 1.300.000");
    expect(formatearValor("tasa_interes_mensual", "0.05076923")).toBe("5,08 %");
    expect(formatearValor("plazo_meses", 3)).toBe("3 meses");
    expect(formatearValor("sedes", ["Bogotá", "Cali"])).toBe("Bogotá, Cali");
  });
  it("vacío y archivos", () => {
    expect(formatearValor("sector", null)).toBe("(vacío)");
    expect(formatearValor("sedes", [])).toBe("(vacío)");
    expect(formatearValor("logo_path", "abc/logo.png")).toBe("(archivo cambiado)");
  });
  it("recorta textos largos", () => {
    const texto = formatearValor("descripcion", "x".repeat(400));
    expect(texto.length).toBe(160);
    expect(texto.endsWith("…")).toBe(true);
  });
});

describe("describirRegistro", () => {
  it("convenios, topes, plataforma y códigos", () => {
    expect(describirRegistro(fila({ operacion: "insert" }))).toBe("Creó el convenio AMB Móvil");
    expect(describirRegistro(fila({}))).toBe("Cambió el convenio AMB Móvil");
    expect(describirRegistro(fila({ operacion: "delete" }))).toBe("Borró el convenio AMB Móvil");
    expect(describirRegistro(fila({ tabla: "grados_credito", registro_id: "PT · 50", etiqueta: null }))).toBe(
      "Cambió el tope de crédito PT al 50 %",
    );
    expect(describirRegistro(fila({ tabla: "configuracion_plataforma", registro_id: "true", etiqueta: null }))).toBe(
      "Cambió la pausa de la plataforma",
    );
    expect(describirRegistro(fila({ tabla: "codigos_referido", etiqueta: "ANARUIZ" }))).toBe("Cambió un código de referido (ahora ANARUIZ)");
    expect(describirRegistro(fila({ tabla: "otra_tabla" }))).toBe("Hizo un cambio");
  });
});

describe("camposCambiados", () => {
  it("un cambio muestra antes y después solo de las columnas conocidas", () => {
    const campos = camposCambiados(
      fila({ antes: { sector: "Salud", id_interno: "x" }, despues: { sector: "Bienestar", id_interno: "y" } }),
    );
    expect(campos).toEqual([{ campo: "Sector", antes: "Salud", despues: "Bienestar" }]);
  });
  it("un alta muestra solo los valores con dato", () => {
    const campos = camposCambiados(
      fila({ operacion: "insert", despues: { nombre_empresa: "AMB Móvil", sector: null, sedes: [], activo: true } }),
    );
    expect(campos).toEqual([
      { campo: "Nombre", antes: null, despues: "AMB Móvil" },
      { campo: "Activo", antes: null, despues: "Sí" },
    ]);
  });
  it("un borrado muestra cómo estaba", () => {
    const campos = camposCambiados(fila({ operacion: "delete", antes: { nombre_empresa: "AMB Móvil" } }));
    expect(campos).toEqual([{ campo: "Nombre", antes: "AMB Móvil", despues: null }]);
  });
  it("tasa y tope en lenguaje claro", () => {
    const campos = camposCambiados(
      fila({
        tabla: "grados_credito",
        antes: { tasa_interes_mensual: 0.0508, capacidad_maxima: 1300000 },
        despues: { tasa_interes_mensual: 0.052, capacidad_maxima: 1400000 },
      }),
    );
    expect(campos).toEqual([
      { campo: "Tope", antes: "$ 1.300.000", despues: "$ 1.400.000" },
      { campo: "Tasa mensual", antes: "5,08 %", despues: "5,20 %" },
    ]);
  });
});

describe("vistaRegistroCambio", () => {
  it("arma la vista con hora de Colombia, rol y sección", () => {
    const v = vistaRegistroCambio(fila({ antes: { activo: true }, despues: { activo: false } }));
    expect(v).toMatchObject({
      id: "1",
      cuando: "4 dic 2026 10:15",
      actorNombre: "Ana Admin",
      actorRol: "Administrador",
      seccion: "Convenios",
      descripcion: "Cambió el convenio AMB Móvil",
      campos: [{ campo: "Activo", antes: "Sí", despues: "No" }],
    });
  });
  it("sin persona es «Sistema»", () => {
    const v = vistaRegistroCambio(fila({ actor_id: null, actor_nombre: null, actor_rol: null }));
    expect(v.actorNombre).toBe("Sistema");
    expect(v.actorRol).toBe("Automático");
  });
  it("una persona que ya no está conserva el nombre", () => {
    const v = vistaRegistroCambio(fila({ actor_nombre: "Exadmin", actor_rol: null }));
    expect(v.actorNombre).toBe("Exadmin");
    expect(v.actorRol).toBe("Persona retirada");
  });
});

describe("esquemaFiltrosRegistro", () => {
  it("acepta filtros válidos", () => {
    expect(
      esquemaFiltrosRegistro.parse({ seccion: "grados_credito", persona: UUID, desde: "2026-12-01", hasta: "2026-12-04", pagina: "2" }),
    ).toEqual({ seccion: "grados_credito", persona: UUID, desde: "2026-12-01", hasta: "2026-12-04", pagina: 2 });
  });
  it("ignora valores inválidos sin fallar", () => {
    expect(esquemaFiltrosRegistro.parse({ seccion: "perfiles", persona: "x", desde: "2026-02-30", pagina: "-1" })).toEqual({
      seccion: undefined,
      persona: undefined,
      desde: undefined,
      hasta: undefined,
      pagina: 1,
    });
  });
  it("intercambia las fechas al revés", () => {
    const f = esquemaFiltrosRegistro.parse({ desde: "2026-12-04", hasta: "2026-12-01" });
    expect([f.desde, f.hasta]).toEqual(["2026-12-01", "2026-12-04"]);
  });
});

describe("cargarRegistroCambios", () => {
  it("llama la RPC con los filtros y devuelve la vista y el total", async () => {
    const rpc = vi.fn(async () => ({ data: [fila({ total: "37" })], error: null }));
    const r = await cargarRegistroCambios({ rpc } as never, { seccion: "convenios", persona: UUID, desde: undefined, hasta: undefined, pagina: 2 });
    expect(rpc).toHaveBeenCalledWith("admin_registro_cambios", {
      p_tabla: "convenios",
      p_actor: UUID,
      p_desde: null,
      p_hasta: null,
      p_limite: FILAS_REGISTRO,
      p_pagina: 2,
    });
    expect(r.total).toBe(37);
    expect(r.cambios[0].descripcion).toBe("Cambió el convenio AMB Móvil");
    expect(r.error).toBe(false);
  });
  it("si la RPC falla devuelve error sin romper la página", async () => {
    const rpc = vi.fn(async () => ({ data: null, error: { code: "42501", message: "no" } }));
    const r = await cargarRegistroCambios({ rpc } as never, { seccion: undefined, persona: undefined, desde: undefined, hasta: undefined, pagina: 1 });
    expect(r).toEqual({ cambios: [], total: 0, error: true });
  });
});
