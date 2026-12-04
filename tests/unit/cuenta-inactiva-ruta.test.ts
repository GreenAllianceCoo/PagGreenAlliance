/**
 * /api/cuenta-inactiva (revisión de seguridad 2026-12-03): solo cierra la
 * sesión de una cuenta que de verdad está inactiva. Un enlace o una imagen
 * en otra página ya no le cierra la sesión a una cuenta activa.
 * Supabase simulado: nunca toca una base real.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));

import { createClient } from "@/lib/supabase/server";
import { GET } from "@/app/api/cuenta-inactiva/route";

type Perfil = { rol: string; activo: boolean } | null;

function clienteSimulado(opciones: {
  usuario: { id: string } | null;
  perfil?: Perfil;
  convenioId?: string | null;
  convenio?: { id: string } | null;
}) {
  const signOut = vi.fn(async () => ({ error: null }));
  const cliente = {
    auth: {
      getUser: vi.fn(async () => ({ data: { user: opciones.usuario } })),
      signOut,
    },
    from: vi.fn((tabla: string) => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({
            data: tabla === "perfiles" ? (opciones.perfil ?? null) : (opciones.convenio ?? null),
          }),
        }),
      }),
    })),
    rpc: vi.fn(async () => ({ data: opciones.convenioId ?? null })),
  };
  vi.mocked(createClient).mockResolvedValue(cliente as never);
  return { signOut };
}

async function destino(): Promise<string> {
  const respuesta = await GET(new NextRequest("https://www.greenallianceco.com/api/cuenta-inactiva"));
  const url = new URL(respuesta.headers.get("location") ?? "");
  return url.pathname + url.search;
}

beforeEach(() => vi.clearAllMocks());

describe("/api/cuenta-inactiva", () => {
  it("asociado activo: no cierra la sesión y va al inicio", async () => {
    const { signOut } = clienteSimulado({ usuario: { id: "u1" }, perfil: { rol: "asociado", activo: true } });
    expect(await destino()).toBe("/");
    expect(signOut).not.toHaveBeenCalled();
  });

  it("admin activo: no cierra la sesión", async () => {
    const { signOut } = clienteSimulado({ usuario: { id: "u1" }, perfil: { rol: "admin", activo: true } });
    expect(await destino()).toBe("/");
    expect(signOut).not.toHaveBeenCalled();
  });

  it("asociado dado de baja: cierra la sesión y muestra el aviso", async () => {
    const { signOut } = clienteSimulado({ usuario: { id: "u1" }, perfil: { rol: "asociado", activo: false } });
    expect(await destino()).toBe("/ingresar?cuenta=inactiva");
    expect(signOut).toHaveBeenCalledOnce();
  });

  it("convenio vigente: no cierra la sesión", async () => {
    const { signOut } = clienteSimulado({
      usuario: { id: "u1" },
      perfil: { rol: "convenio", activo: true },
      convenioId: "c1",
      convenio: { id: "c1" },
    });
    expect(await destino()).toBe("/");
    expect(signOut).not.toHaveBeenCalled();
  });

  it("convenio oculto o eliminado: cierra la sesión", async () => {
    const { signOut } = clienteSimulado({
      usuario: { id: "u1" },
      perfil: { rol: "convenio", activo: true },
      convenioId: null,
    });
    expect(await destino()).toBe("/ingresar?cuenta=inactiva");
    expect(signOut).toHaveBeenCalledOnce();
  });

  it("sin sesión: va al aviso sin llamar a signOut", async () => {
    const { signOut } = clienteSimulado({ usuario: null });
    expect(await destino()).toBe("/ingresar?cuenta=inactiva");
    expect(signOut).not.toHaveBeenCalled();
  });
});
