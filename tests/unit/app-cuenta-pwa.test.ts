import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { parse } from "acorn";
import { describe, expect, it } from "vitest";
import manifest from "@/app/manifest";

const raiz = process.cwd();
const sw = readFileSync(join(raiz, "public/sw.js"), "utf8");

describe("app del asociado: manifiesto", () => {
  const m = manifest();

  it("abre en la cuenta, en modo app, conservando la identidad del carné instalado", () => {
    expect(m.start_url).toBe("/cuenta");
    // Igual que en el PR 57: los teléfonos que ya instalaron el carné se actualizan.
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

  it("los accesos directos van solo a la cuenta", () => {
    for (const atajo of m.shortcuts ?? []) {
      expect(atajo.url.startsWith("/cuenta")).toBe(true);
    }
  });
});

describe("app del asociado: service worker", () => {
  it("usa solo JavaScript que Safari 12–14 entiende (ES2017, sin compilar)", () => {
    expect(() => parse(sw, { ecmaVersion: 2017, sourceType: "script" })).not.toThrow();
  });

  it("solo guarda copias de /cuenta, nunca de admin, asesor ni convenio", () => {
    expect(sw).toContain('p !== "/cuenta" && p.indexOf("/cuenta/") !== 0');
    for (const ruta of ["/admin", "/asesor", "/convenio"]) {
      expect(sw).not.toContain(`"${ruta}`);
    }
    // El PDF del carné es una descarga: no se guarda.
    expect(sw).toContain('"/cuenta/carne/pdf"');
  });

  it("borra todas las copias al cerrar sesión o si la sesión ya no sirve", () => {
    expect(sw).toContain("borrar-cuenta");
    // Los teléfonos con la página vieja del carné aún mandan este mensaje.
    expect(sw).toContain("borrar-carne");
    expect(sw).toMatch(/opaqueredirect[\s\S]{0,200}borrarCuenta\(\)/);
  });

  it("las copias vencen a los 30 días", () => {
    expect(sw).toContain("var MAX_DIAS = 30;");
  });

  it("la página sin conexión existe y no depende de Next", () => {
    const html = readFileSync(join(raiz, "public/sin-conexion.html"), "utf8");
    expect(html).toContain('href="/cuenta"');
    expect(html).toContain("/cuenta/carne");
    expect(html).not.toContain("/_next/");
  });
});

describe("app del asociado: al cerrar sesión", () => {
  it("/ingresar borra las copias de la cuenta y del carné", () => {
    const limpiar = readFileSync(join(raiz, "components/app/LimpiarDatosGuardados.tsx"), "utf8");
    expect(limpiar).toContain('"ga-cuenta-"');
    expect(limpiar).toContain('"ga-carne-"');
    const ingresar = readFileSync(join(raiz, "app/ingresar/page.tsx"), "utf8");
    expect(ingresar).toContain("<LimpiarDatosGuardados />");
  });
});

describe("app del asociado: las copias son de quien tiene la sesión", () => {
  it("proxy.ts marca cada pantalla de /cuenta con una huella del usuario, no con sus datos", () => {
    const proxy = readFileSync(join(raiz, "proxy.ts"), "utf8");
    expect(proxy).toContain('"x-ga-usuario"');
    expect(proxy).toMatch(/if \(user && esCuenta\) response\.headers\.set\(CABECERA_USUARIO, await huellaUsuario\(user\.id\)\)/);
    expect(proxy).toContain('crypto.subtle.digest("SHA-256"');
  });

  it("el service worker solo guarda pantallas que dicen de quién son y borra las de otra persona", () => {
    expect(sw).toContain('var CABECERA_USUARIO = "x-ga-usuario";');
    expect(sw).toMatch(/if \(!usuario\) return Promise\.resolve\(false\)/);
    expect(sw).toMatch(/if \(dueno === usuario\) return;\s*return borrarCuenta\(\)/);
  });

  it("sin internet solo muestra copias de la misma persona", () => {
    expect(sw).toContain('guardada.headers.get(CABECERA_USUARIO) === dueno');
  });

  it("la versión subió para borrar las copias viejas, que no decían de quién eran", () => {
    expect(sw).toContain('var VERSION = "v4";');
  });
});
