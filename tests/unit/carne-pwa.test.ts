import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { parse } from "acorn";
import { describe, expect, it } from "vitest";
import manifest from "@/app/manifest";

const raiz = process.cwd();
const sw = readFileSync(join(raiz, "public/sw.js"), "utf8");

describe("carné instalable: manifiesto", () => {
  const m = manifest();

  it("abre directo en el carné, en modo app", () => {
    expect(m.start_url).toBe("/cuenta/carne");
    expect(m.id).toBe("/cuenta/carne");
    expect(m.display).toBe("standalone");
  });

  it("trae íconos 192, 512 y maskable que existen en public/", () => {
    const iconos = m.icons ?? [];
    expect(iconos.map((i) => i.sizes)).toEqual(expect.arrayContaining(["192x192", "512x512"]));
    expect(iconos.some((i) => i.purpose === "maskable")).toBe(true);
    for (const icono of iconos) {
      expect(existsSync(join(raiz, "public", icono.src))).toBe(true);
    }
  });
});

describe("carné instalable: service worker", () => {
  it("usa solo JavaScript que Safari 12–14 entiende (ES2017, sin compilar)", () => {
    expect(() => parse(sw, { ecmaVersion: 2017, sourceType: "script" })).not.toThrow();
  });

  it("solo guarda páginas del carné, nunca el resto de la cuenta", () => {
    expect(sw).toContain('"/cuenta/carne"');
    expect(sw).toContain("borrar-carne");
    // El resto de /cuenta sin internet muestra la página genérica, no una copia.
    expect(sw).toContain("/sin-conexion.html");
  });

  it("la página sin conexión existe y no depende de Next", () => {
    const html = readFileSync(join(raiz, "public/sin-conexion.html"), "utf8");
    expect(html).toContain("/cuenta/carne");
    expect(html).not.toContain("/_next/");
  });
});
