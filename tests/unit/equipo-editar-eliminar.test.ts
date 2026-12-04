import { describe, expect, it } from "vitest";
import {
  FOTO_EQUIPO_POR_DEFECTO,
  rutaFotoEquipoValida,
  rutaNuevaFotoEquipo,
  tipoRealDeImagen,
  urlFotoEquipo,
} from "@/lib/equipo/fotos";
import { esquemaEditarAsesor, esquemaEliminarAsesor, leerFormularioEditarAsesor } from "@/lib/validaciones/admin";

const ID = "3f2b8c1e-1a2b-4c3d-8e9f-0a1b2c3d4e5f";

describe("fotos del equipo", () => {
  it("arma una ruta que cumple el check de la base", () => {
    const ruta = rutaNuevaFotoEquipo(ID, "image/jpeg", "LQ2X3K-ab12cd");
    expect(ruta).toBe(`${ID}/foto-lq2x3kab12cd.jpg`);
    expect(rutaFotoEquipoValida(ruta)).toBe(true);
    expect(rutaFotoEquipoValida(rutaNuevaFotoEquipo(ID, "image/png", "abc12345"))).toBe(true);
  });

  it("rechaza rutas raras", () => {
    expect(rutaFotoEquipoValida("../otro/foto.jpg")).toBe(false);
    expect(rutaFotoEquipoValida(`${ID}/foto.webp`)).toBe(false);
  });

  it("reconoce JPG y PNG por sus primeros bytes, no por el nombre", () => {
    expect(tipoRealDeImagen(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe("image/jpeg");
    expect(tipoRealDeImagen(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d]))).toBe("image/png");
    expect(tipoRealDeImagen(new Uint8Array([0x52, 0x49, 0x46, 0x46]))).toBeNull(); // WebP/RIFF
    expect(tipoRealDeImagen(new TextEncoder().encode("<svg"))).toBeNull();
  });

  it("URL pública o avatar por defecto", () => {
    const ruta = rutaNuevaFotoEquipo(ID, "image/jpeg", "abc12345");
    expect(urlFotoEquipo(ruta, "https://x.supabase.co/")).toBe(
      `https://x.supabase.co/storage/v1/object/public/fotos-equipo/${ruta}`,
    );
    expect(urlFotoEquipo(null, "https://x.supabase.co")).toBe(FOTO_EQUIPO_POR_DEFECTO);
    expect(urlFotoEquipo("malo", "https://x.supabase.co")).toBe(FOTO_EQUIPO_POR_DEFECTO);
  });
});

describe("editar asesor", () => {
  const form = (campos: Record<string, string>) => {
    const f = new FormData();
    for (const [k, v] of Object.entries(campos)) f.set(k, v);
    return leerFormularioEditarAsesor(f);
  };

  it("normaliza nombre y celular y lee la casilla", () => {
    const r = esquemaEditarAsesor.safeParse(
      form({ perfilId: ID, nombre: "  Carolina   Vera ", telefono: "+57 300 123 4567", descripcion: " Hola ", mostrar: "on" }),
    );
    expect(r.success).toBe(true);
    if (!r.success) return;
    expect(r.data).toMatchObject({ nombre: "Carolina Vera", telefono: "3001234567", descripcion: "Hola", mostrar: true, quitarFoto: false });
  });

  it("casilla sin marcar = no se muestra; celular vacío = sin celular", () => {
    const r = esquemaEditarAsesor.safeParse(form({ perfilId: ID, nombre: "Miguel Rueda", telefono: "", descripcion: "" }));
    expect(r.success && r.data.mostrar).toBe(false);
    expect(r.success && r.data.telefono).toBeNull();
  });

  it("rechaza nombre con números y descripción larga", () => {
    expect(esquemaEditarAsesor.safeParse(form({ perfilId: ID, nombre: "M1guel", telefono: "", descripcion: "" })).success).toBe(false);
    expect(
      esquemaEditarAsesor.safeParse(form({ perfilId: ID, nombre: "Miguel", telefono: "", descripcion: "a".repeat(401) })).success,
    ).toBe(false);
  });
});

describe("eliminar asesor", () => {
  it("«ninguno» = sin asesor; motivo obligatorio", () => {
    const r = esquemaEliminarAsesor.safeParse({ perfilId: ID, reasignarA: "ninguno", motivo: "  Se retiró   de la cooperativa " });
    expect(r.success && r.data).toMatchObject({ reasignarA: null, motivo: "Se retiró de la cooperativa" });
    expect(esquemaEliminarAsesor.safeParse({ perfilId: ID, reasignarA: ID, motivo: "no" }).success).toBe(false);
    expect(esquemaEliminarAsesor.safeParse({ perfilId: ID, reasignarA: "x", motivo: "Motivo válido" }).success).toBe(false);
  });
});
