import { existsSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { respaldoSinWebp } from "@/components/ui/ImagenCompatible";

/**
 * Safari en macOS 10.15 o anterior no abre WebP. Los logos de convenios del
 * sitio son WebP y caen a un PNG con el mismo nombre (ImagenCompatible).
 */
describe("respaldo sin WebP para Mac antiguos", () => {
  it("da el PNG de al lado solo para WebP del propio sitio", () => {
    expect(respaldoSinWebp("/convenios/logos/amb-movil.webp")).toBe("/convenios/logos/amb-movil.png");
    expect(respaldoSinWebp("/convenios/logos/LOGO.WEBP")).toBe("/convenios/logos/LOGO.png");
    expect(respaldoSinWebp("https://x.supabase.co/storage/v1/object/public/convenios-logos/a.webp")).toBeNull();
    expect(respaldoSinWebp("/convenios/logos/amb-movil.png")).toBeNull();
    expect(respaldoSinWebp("blob:https://greenallianceco.com/123")).toBeNull();
  });

  it("cada WebP de public/ tiene su PNG (si no, el Mac antiguo no ve la imagen)", () => {
    const sinRespaldo: string[] = [];
    const recorrer = (carpeta: string) => {
      for (const nombre of readdirSync(carpeta)) {
        const ruta = join(carpeta, nombre);
        if (statSync(ruta).isDirectory()) recorrer(ruta);
        else if (nombre.toLowerCase().endsWith(".webp") && !existsSync(ruta.replace(/\.webp$/i, ".png"))) sinRespaldo.push(ruta);
      }
    };
    recorrer(join(process.cwd(), "public"));
    expect(sinRespaldo).toEqual([]);
  });
});
