import { beforeEach, describe, expect, it, vi } from "vitest";

const exigirAdminOSecretario = vi.fn();
vi.mock("@/lib/admin/servidor", () => ({ exigirAdminOSecretario: () => exigirAdminOSecretario() }));
vi.mock("@/lib/servidor/registro", () => ({ registrar: vi.fn() }));

import { NextRequest } from "next/server";
import { GET } from "@/app/admin/buscar/route";
import {
  agrupar,
  filtrarSecciones,
  normalizar,
  normalizarResultados,
  seccionesBuscables,
  textoAtajo,
} from "@/lib/admin/buscador";

describe("buscador del admin: secciones", () => {
  it("normaliza sin tildes ni mayúsculas", () => {
    expect(normalizar("  Créditos ÑANDÚ ")).toBe("creditos nandu");
  });
  it("el secretario solo ve sus secciones; el admin además Registro y Publicaciones", () => {
    const sec = seccionesBuscables("secretario").map((s) => s.href);
    expect(sec).toEqual(["/admin", "/admin/afiliaciones", "/admin/creditos", "/admin/asociados", "/admin/perfil"]);
    const adm = seccionesBuscables("admin").map((s) => s.href);
    expect(adm).toContain("/admin/registro");
    expect(adm).toContain("/admin/sorteo");
  });
  it("encuentra por nombre o por lo que hace la sección", () => {
    const s = seccionesBuscables("admin");
    expect(filtrarSecciones(s, "credi").map((x) => x.titulo)).toEqual(["Créditos"]);
    expect(filtrarSecciones(s, "rifa").map((x) => x.titulo)).toEqual(["Sorteo"]);
    expect(filtrarSecciones(s, "PRÉSTAMOS").map((x) => x.titulo)).toEqual(["Créditos"]);
    expect(filtrarSecciones(s, "")).toHaveLength(s.length);
    expect(filtrarSecciones(seccionesBuscables("secretario"), "rifa")).toEqual([]);
  });
  it("atajo según el sistema", () => {
    expect(textoAtajo("MacIntel")).toBe("⌘ K");
    expect(textoAtajo("iPad")).toBe("⌘ K");
    expect(textoAtajo("Win32")).toBe("Ctrl K");
    expect(textoAtajo(undefined)).toBe("Ctrl K");
  });
});

describe("buscador del admin: resultados de la base", () => {
  it("solo acepta tipos conocidos y enlaces internos del admin", () => {
    const r = normalizarResultados([
      { tipo: "asociado", id: "1", titulo: "Ana", detalle: "C.C. ••1234", href: "/admin/asociados/1" },
      { tipo: "asociado", id: "2", titulo: "Mala", href: "https://otro.sitio/x" },
      { tipo: "asociado", id: "3", titulo: "Mala", href: "/cuenta" },
      { tipo: "raro", id: "4", titulo: "X", href: "/admin" },
      { tipo: "convenio", id: "5", titulo: "Óptica", href: "/admin/convenios" },
      null,
    ]);
    expect(r.map((x) => x.id)).toEqual(["1", "5"]);
    expect(normalizarResultados({})).toEqual([]);
  });
  it("agrupa en orden: secciones, asociados, afiliaciones, equipo, convenios", () => {
    const g = agrupar([
      { tipo: "convenio", id: "c", titulo: "", detalle: "", href: "/admin/convenios" },
      { tipo: "asociado", id: "a", titulo: "", detalle: "", href: "/admin/asociados/a" },
      { tipo: "seccion", id: "/admin", titulo: "", detalle: "", href: "/admin" },
    ]);
    expect(g.map((x) => x.tipo)).toEqual(["seccion", "asociado", "convenio"]);
  });
});

describe("GET /admin/buscar", () => {
  const rpc = vi.fn();
  beforeEach(() => {
    rpc.mockReset();
    exigirAdminOSecretario.mockReset();
    exigirAdminOSecretario.mockResolvedValue({ supabase: { rpc }, rol: "admin" });
  });
  const pedir = (q: string) => GET(new NextRequest(`http://localhost/admin/buscar?q=${encodeURIComponent(q)}`));

  it("con menos de 2 letras no consulta la base", async () => {
    const r = await pedir("a");
    expect(await r.json()).toEqual({ resultados: [] });
    expect(rpc).not.toHaveBeenCalled();
  });
  it("consulta admin_buscar con la sesión y responde sin caché", async () => {
    rpc.mockResolvedValue({ data: [{ tipo: "asociado", id: "1", titulo: "Ana", detalle: "", href: "/admin/asociados/1" }], error: null });
    const r = await pedir("  ana  ");
    expect(rpc).toHaveBeenCalledWith("admin_buscar", { p_texto: "ana" });
    expect(r.headers.get("cache-control")).toContain("no-store");
    expect((await r.json()).resultados).toHaveLength(1);
  });
  it("corta el texto a 60 caracteres", async () => {
    rpc.mockResolvedValue({ data: [], error: null });
    await pedir("x".repeat(100));
    expect(rpc).toHaveBeenCalledWith("admin_buscar", { p_texto: "x".repeat(60) });
  });
  it("si la base falla, 500 sin datos", async () => {
    rpc.mockResolvedValue({ data: null, error: { code: "42501", message: "no" } });
    const r = await pedir("ana");
    expect(r.status).toBe(500);
  });
});
