import { describe, expect, it } from "vitest";
import { fotoDemoDeQuienesSomos } from "@/lib/equipo/fotoDemo";
import { FOTO_EQUIPO_POR_DEFECTO } from "@/lib/equipo/fotos";
import { CODIGO_REFERIDO_DEMO, referidosDemo } from "@/lib/admin/cuentaDemo";

const URL_SB = "https://ejemplo.supabase.co";

describe("fotoDemoDeQuienesSomos", () => {
  it("usa la foto pública subida en /admin/asesores si existe", () => {
    const ruta = "123e4567-e89b-12d3-a456-426614174000/foto-abc12345.jpg";
    expect(fotoDemoDeQuienesSomos("Cualquiera", ruta, URL_SB)).toBe(
      `${URL_SB}/storage/v1/object/public/fotos-equipo/${ruta}`,
    );
  });

  it("encuentra al equipo directivo por nombre, sin tildes ni mayúsculas y con apellidos extra", () => {
    expect(fotoDemoDeQuienesSomos("RICARDO VARÓN", null, URL_SB)).toBe("/quienes-somos/ricardo-varon.jpg");
    expect(fotoDemoDeQuienesSomos("Breinner Prieto Gómez", null, URL_SB)).toBe("/quienes-somos/breinner-prieto.jpg");
    expect(fotoDemoDeQuienesSomos("Sebastián Sandoval", null, URL_SB)).toBe("/quienes-somos/sebastian-sandoval.jpg");
  });

  it("sin coincidencia usa el avatar por defecto (no confunde con un solo nombre)", () => {
    expect(fotoDemoDeQuienesSomos("Sebastian Pérez", null, URL_SB)).toBe(FOTO_EQUIPO_POR_DEFECTO);
    expect(fotoDemoDeQuienesSomos("Admin", "ruta-invalida.jpg", URL_SB)).toBe(FOTO_EQUIPO_POR_DEFECTO);
  });
});

describe("referidosDemo", () => {
  it("usa la meta y el monto reales del programa con un avance de ejemplo", () => {
    const d = referidosDemo({ activo: true, meta: 5, monto: 500000 }, "https://x/afiliacion?ref=VERDE7");
    expect(d.codigo).toBe(CODIGO_REFERIDO_DEMO);
    expect(d.codigo).not.toMatch(/[O0I1]/);
    expect(d).toMatchObject({ meta: 5, monto: 500000, validos: 2, enProceso: 1, bonoEstado: null, personalizado: false });
  });

  it("nunca muestra la meta ya cumplida aunque la meta sea baja", () => {
    expect(referidosDemo({ activo: true, meta: 1, monto: 1 }, "").validos).toBe(0);
  });
});
