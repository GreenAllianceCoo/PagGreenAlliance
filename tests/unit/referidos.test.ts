/**
 * Códigos de referido (20261202000000): reglas del código en el navegador,
 * que coincidan con las de la base, el campo opcional del registro y lo que
 * pasa de la solicitud al perfil al aprobar.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { datosPerfilDeAfiliacion } from "@/lib/admin/afiliacion";
import {
  codigoBloqueado,
  formatearPesos,
  formatoCodigoValido,
  normalizarCodigoReferido,
  PALABRAS_BLOQUEADAS,
  RESERVADOS,
  revisarCodigoPersonalizado,
  rutaAfiliacionConCodigo,
} from "@/lib/referidos/codigo";
import { aplicarValores, SECCIONES_TERMINOS_REFERIDOS } from "@/lib/referidos/terminos";
import { crearEsquemaDatosAfiliacion, MENSAJES_AFILIACION } from "@/lib/validaciones/afiliacion";

const MIGRACION = readFileSync(
  new URL("../../supabase/migrations/20261202000000_codigos_referido.sql", import.meta.url),
  "utf8",
);

/** Saca la lista `array[...]` que sigue a `marcador` en la migración. */
function listaSql(marcador: string): string[] {
  const desde = MIGRACION.indexOf(marcador);
  expect(desde).toBeGreaterThan(-1);
  const bloque = MIGRACION.slice(desde, MIGRACION.indexOf("]", desde));
  return [...bloque.matchAll(/'([A-Z]+)'/g)].map((m) => m[1]);
}

describe("código de referido", () => {
  it("normaliza: mayúsculas, sin espacios, puntos ni guiones", () => {
    expect(normalizarCodigoReferido(" juan-pérez ")).toBe("JUANPÉREZ");
    expect(normalizarCodigoReferido("k7p 3q.x_")).toBe("K7P3QX");
  });

  it("formato: 4 a 12 letras o números (sin tildes)", () => {
    expect(formatoCodigoValido("K7P3QX")).toBe(true);
    expect(formatoCodigoValido("ABC")).toBe(false);
    expect(formatoCodigoValido("ABCDEFGHIJKLM")).toBe(false);
    expect(formatoCodigoValido("JUANPÉREZ")).toBe(false);
  });

  it("bloquea palabras ofensivas, también con números, y las reservadas", () => {
    expect(codigoBloqueado("PUTA1")).toBe(true);
    expect(codigoBloqueado("PU7A")).toBe(true);
    expect(codigoBloqueado("ADMIN")).toBe(true);
    expect(codigoBloqueado("ADMINJUAN")).toBe(false);
    expect(codigoBloqueado("JUANPEREZ")).toBe(false);
  });

  it("revisión previa: mensaje o null", () => {
    expect(revisarCodigoPersonalizado("ab")).toMatch(/4 a 12/);
    expect(revisarCodigoPersonalizado("mierda")).toMatch(/no está permitido/);
    expect(revisarCodigoPersonalizado("sargento-ruiz")).toBeNull();
  });

  it("las listas de palabras coinciden con public.codigo_referido_bloqueado()", () => {
    expect(listaSql("select p_codigo = any (array[")).toEqual([...RESERVADOS]);
    expect(listaSql("from unnest(array[")).toEqual([...PALABRAS_BLOQUEADAS]);
  });

  it("enlace de registro y pesos", () => {
    expect(rutaAfiliacionConCodigo("K7P3QX")).toBe("/afiliacion?ref=K7P3QX");
    expect(formatearPesos(500000)).toMatch(/^\$500\.000$/);
  });
});

describe("campo opcional en el registro", () => {
  const esquema = crearEsquemaDatosAfiliacion({
    grados: [{ codigo: "PT", nombre: "Patrullero", policia: true, ejercito: false, grupoCredito: null, orden: 1, seleccionable: true }],
    asesores: [],
  });
  const base = {
    nombres: "Ana",
    apellidos: "Gil",
    cedula: "1234567",
    institucion: "policia",
    grado_id: "PT",
    nequi: "3001112233",
    nomina_entidad: "Bancolombia",
    nomina_entidad_otra: "",
    nomina_tipo: "ahorros",
    nomina_numero: "12345678",
    celular: "3001112233",
    correo_institucional: "ana@correo.policia.gov.co",
    email: "ana@gmail.com",
    asesor_id: "",
    mensaje: "",
    acepto_datos: true,
  };

  function errorDelCodigo(codigo: string) {
    const r = esquema.safeParse({ ...base, codigo_referido: codigo });
    return r.success ? undefined : r.error.issues.find((i) => i.path[0] === "codigo_referido")?.message;
  }

  it("vacío no da error y queda null; con formato queda en mayúsculas", () => {
    expect(errorDelCodigo("")).toBeUndefined();
    expect(errorDelCodigo("  k7p3qx ")).toBeUndefined();
    const r = esquema.safeParse({ ...base, codigo_referido: "k7p-3qx" });
    expect(r.success && r.data.codigo_referido).toBe("K7P3QX");
  });

  it("formato inválido da el mensaje del campo", () => {
    expect(errorDelCodigo("ab")).toBe(MENSAJES_AFILIACION.codigoReferidoFormato);
    expect(errorDelCodigo("código!")).toBe(MENSAJES_AFILIACION.codigoReferidoFormato);
  });
});

describe("al aprobar", () => {
  it("referido_por pasa de la solicitud al perfil", () => {
    expect(datosPerfilDeAfiliacion({ cedula: "1", grado: "PT", referido_por: "abc" }).referido_por).toBe("abc");
    expect(datosPerfilDeAfiliacion({ cedula: "1", grado: "PT", referido_por: null })).not.toHaveProperty("referido_por");
  });
});

describe("términos y condiciones", () => {
  it("reemplaza meta y monto vigentes", () => {
    const bono = SECCIONES_TERMINOS_REFERIDOS.find((s) => s.titulo.includes("bono"))!;
    expect(aplicarValores(bono.parrafos[0], { meta: 5, monto: "$500.000" })).toContain("5 referidos válidos, gana un bono de $500.000");
  });
});
