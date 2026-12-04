import { describe, expect, it } from "vitest";
import { cargoDirectivo, tieneFotoPropia } from "@/lib/equipo/fotoDemo";
import { esquemaMiPerfil, leerFormularioMiPerfil } from "@/lib/validaciones/admin";
import { seccionesDelRol } from "@/components/admin/secciones";

describe("Mi perfil del equipo", () => {
  it("el cargo del equipo directivo sale de Quiénes somos", () => {
    expect(cargoDirectivo("Ricardo Varón")).toBe("CEO");
    expect(cargoDirectivo("BREINNER PRIETO GÓMEZ")).toBe("COO");
    expect(cargoDirectivo("Sebastián Sandoval")).toBe("CTO");
    expect(cargoDirectivo("Sebastian Pérez")).toBeNull();
  });

  it("solo cuenta como foto propia una ruta válida del bucket", () => {
    expect(tieneFotoPropia(null)).toBe(false);
    expect(tieneFotoPropia("ruta-invalida.jpg")).toBe(false);
    expect(tieneFotoPropia("0b0f7c2e-1111-4a5b-9c3d-123456789abc/foto-abc12345.jpg")).toBe(true);
  });

  it("el formulario no recibe el nombre ni a quién editar", () => {
    const fd = new FormData();
    fd.set("telefono", "300 123 4567");
    fd.set("descripcion", "  Hola   equipo ");
    fd.set("nombre", "Otro nombre");
    fd.set("perfilId", "0b0f7c2e-1111-4a5b-9c3d-123456789abc");
    const entrada = leerFormularioMiPerfil(fd);
    expect(entrada).toEqual({ telefono: "300 123 4567", descripcion: "  Hola   equipo ", quitarFoto: "false" });
    const r = esquemaMiPerfil.safeParse(entrada);
    expect(r.success).toBe(true);
    if (r.success) expect(r.data).toEqual({ telefono: "3001234567", descripcion: "Hola equipo", quitarFoto: false });
  });

  it("rechaza un celular que no es de Colombia", () => {
    expect(esquemaMiPerfil.safeParse({ telefono: "12345", descripcion: "", quitarFoto: "false" }).success).toBe(false);
  });

  it("admin y secretaría ven «Mi perfil» en el menú", () => {
    expect(seccionesDelRol("admin").map((s) => s.clave)).toContain("perfil");
    expect(seccionesDelRol("secretario").map((s) => s.clave)).toContain("perfil");
  });
});
