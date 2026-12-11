/**
 * Alertas automáticas del admin (migración 20261212000000): cómo se muestran
 * las filas de admin_alertas_automaticas() y las acciones «Marcar atendida» y
 * «Fecha de nacimiento». Supabase simulado (nunca habla con una base real).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
const rpc = vi.fn();
vi.mock("@/lib/admin/servidor", () => ({
  exigirAdmin: vi.fn(async () => ({ supabase: { rpc }, userId: "admin", nombre: "Admin" })),
}));

import { listarAlertasAutomaticas, contarAlertasAutomaticas } from "@/lib/admin/alertasAutomaticas";
import { atenderAlertaAutomatica } from "@/app/admin/alertas/actions";
import { guardarFechaNacimiento } from "@/app/admin/asociados/nacimiento-actions";

const ID = "11111111-2222-3333-4444-555555555555";

function datos(campos: Record<string, string>) {
  const f = new FormData();
  for (const [k, v] of Object.entries(campos)) f.set(k, v);
  return f;
}

beforeEach(() => {
  vi.useFakeTimers();
  // 11-dic-2026, 10 a. m. en Colombia.
  vi.setSystemTime(new Date("2026-12-11T15:00:00Z"));
  rpc.mockReset();
});
afterEach(() => vi.useRealTimers());

describe("listarAlertasAutomaticas", () => {
  it("agrupa por tipo, en el orden de la bandeja, con textos y enlaces", async () => {
    rpc.mockResolvedValue({
      data: [
        { tipo: "cumpleanos", clave: `cumpleanos:${ID}:2026`, asociado_id: ID, referencia_id: null, nombre: "Ana Pérez", telefono: "3001112233", fecha: "2026-12-11", monto: null },
        { tipo: "entrega_pago", clave: `entrega_pago:${ID}`, asociado_id: ID, referencia_id: ID, nombre: "Beto", telefono: null, fecha: "2026-12-10", monto: "546000" },
        { tipo: "afiliacion_pendiente", clave: `afiliacion_pendiente:${ID}`, asociado_id: null, referencia_id: ID, nombre: "Caro", telefono: "3001112234", fecha: "2026-12-05", monto: null },
        { tipo: "desconocido", clave: "x", asociado_id: null, referencia_id: null, nombre: "X", telefono: null, fecha: "2026-12-11", monto: null },
      ],
      error: null,
    });
    const { grupos, total, error } = await listarAlertasAutomaticas({ rpc } as never);
    expect(error).toBe(false);
    expect(total).toBe(3);
    expect(grupos.map((g) => g.tipo)).toEqual(["entrega_pago", "afiliacion_pendiente", "cumpleanos"]);

    const [pago] = grupos[0].filas;
    expect(pago.urgente).toBe(true);
    expect(pago.atendible).toBe(true);
    expect(pago.detalle).toContain("se debía entregar");
    expect(pago.enlace.href).toBe(`/admin/asociados/${ID}`);
    expect(pago.whatsappUrl).toBeNull();

    const [afiliacion] = grupos[1].filas;
    expect(afiliacion.atendible).toBe(false);
    expect(afiliacion.detalle).toContain("6 días sin revisar");
    expect(afiliacion.enlace.href).toBe(`/admin/afiliaciones/${ID}`);
    expect(afiliacion.urgente).toBe(true);

    const [cumple] = grupos[2].filas;
    expect(cumple.detalle).toBe("¡Cumple años hoy!");
    expect(cumple.whatsappUrl).toMatch(/^https:\/\/wa\.me\/573001112233\?text=/);
    expect(decodeURIComponent(cumple.whatsappUrl!)).toContain("Feliz cumpleaños, Ana");
  });

  it("sin la migración aplicada no muestra error ni cuenta nada", async () => {
    rpc.mockResolvedValue({ data: null, error: { code: "PGRST202", message: "no existe" } });
    expect(await listarAlertasAutomaticas({ rpc } as never)).toEqual({ grupos: [], total: 0, error: false });
    expect(await contarAlertasAutomaticas({ rpc } as never)).toBe(0);
  });

  it("otro error sí se muestra", async () => {
    rpc.mockResolvedValue({ data: null, error: { code: "42501", message: "Solo un administrador" } });
    expect((await listarAlertasAutomaticas({ rpc } as never)).error).toBe(true);
  });
});

describe("atenderAlertaAutomatica", () => {
  it("rechaza claves que no son de alertas atendibles", async () => {
    expect(await atenderAlertaAutomatica({}, datos({ clave: `credito_pendiente:${ID}` }))).toEqual({ error: "Falta la alerta." });
    expect(rpc).not.toHaveBeenCalled();
  });

  it("marca la alerta con la RPC", async () => {
    rpc.mockResolvedValue({ error: null });
    const r = await atenderAlertaAutomatica({}, datos({ clave: `sin_pago:${ID}:2026-12` }));
    expect(r).toEqual({ mensaje: "Alerta atendida." });
    expect(rpc).toHaveBeenCalledWith("admin_atender_alerta_auto", { p_clave: `sin_pago:${ID}:2026-12` });
  });
});

describe("guardarFechaNacimiento", () => {
  it("arma la fecha con día, mes y año", async () => {
    rpc.mockResolvedValue({ error: null });
    const r = await guardarFechaNacimiento({}, datos({ asociadoId: ID, dia: "4", mes: "7", anio: "1990" }));
    expect(r.mensaje).toBe("Fecha de nacimiento guardada.");
    expect(rpc).toHaveBeenCalledWith("admin_fijar_fecha_nacimiento", { p_asociado_id: ID, p_fecha: "1990-07-04" });
  });

  it("vacío quita la fecha; incompleta o imposible no se envía", async () => {
    rpc.mockResolvedValue({ error: null });
    expect((await guardarFechaNacimiento({}, datos({ asociadoId: ID }))).mensaje).toBe("Fecha de nacimiento quitada.");
    expect(rpc).toHaveBeenLastCalledWith("admin_fijar_fecha_nacimiento", { p_asociado_id: ID, p_fecha: null });
    rpc.mockClear();
    expect((await guardarFechaNacimiento({}, datos({ asociadoId: ID, dia: "4" }))).error).toBe("Elige el día, el mes y el año.");
    expect((await guardarFechaNacimiento({}, datos({ asociadoId: ID, dia: "31", mes: "2", anio: "1990" }))).error).toContain("no existe");
    expect(rpc).not.toHaveBeenCalled();
  });
});
