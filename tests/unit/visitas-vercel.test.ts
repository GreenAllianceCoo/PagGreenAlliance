import { describe, expect, it } from "vitest";
import { agrupar, cargarVisitas, fechaBogota, FILTRO_PUBLICAS, nombreOrigen, nombrePagina, serieDias } from "@/lib/admin/visitas";

const AHORA = new Date("2026-12-15T21:00:00Z");

type Llamada = { url: URL; auth: string | null };

/** fetch falso que responde como la API de Web Analytics de Vercel. */
function fetchFalso(responder: (u: URL) => { status: number; body: unknown }) {
  const llamadas: Llamada[] = [];
  const f = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input));
    llamadas.push({ url, auth: new Headers(init?.headers).get("authorization") });
    const r = responder(url);
    return new Response(JSON.stringify(r.body), { status: r.status, headers: { "content-type": "application/json" } });
  }) as typeof fetch;
  return { f, llamadas };
}

function respuestaOk(u: URL) {
  if (u.pathname.endsWith("/count")) return { status: 200, body: { data: { pageviews: 120, visitors: 40 }, version: 1 } };
  const by = u.searchParams.get("by");
  const filas: Record<string, unknown[]> = {
    day: [{ timestamp: "2026-12-14T00:00:00.000Z", pageviews: 30, visitors: 10 }],
    requestPath: [
      { requestPath: "/", pageviews: 80, visitors: 30 },
      { requestPath: "/afiliacion", pageviews: 20, visitors: 12 },
    ],
    referrerHostname: [
      { referrerHostname: "", pageviews: 50, visitors: 20 },
      { referrerHostname: "l.instagram.com", pageviews: 10, visitors: 5 },
      { referrerHostname: "www.instagram.com", pageviews: 6, visitors: 3 },
    ],
    deviceType: [
      { deviceType: "mobile", pageviews: 90, visitors: 30 },
      { deviceType: "desktop", pageviews: 30, visitors: 10 },
    ],
    country: [{ country: "CO", pageviews: 110, visitors: 38 }],
  };
  return { status: 200, body: { data: filas[by ?? ""] ?? [] } };
}

describe("visitas de Vercel en el Resumen", () => {
  it("sin token no llama a Vercel", async () => {
    const { f, llamadas } = fetchFalso(respuestaOk);
    expect(await cargarVisitas({}, f, AHORA)).toEqual({ estado: "sin_token" });
    expect(llamadas).toHaveLength(0);
  });

  it("pide 7 y 30 días solo de páginas públicas, con el token en la cabecera", async () => {
    const { f, llamadas } = fetchFalso(respuestaOk);
    const r = await cargarVisitas({ VERCEL_ANALYTICS_TOKEN: "tok" }, f, AHORA);
    expect(r.estado).toBe("ok");
    if (r.estado !== "ok") return;
    expect(llamadas.every((l) => l.auth === "Bearer tok")).toBe(true);
    expect(llamadas.every((l) => !l.url.toString().includes("tok"))).toBe(true);
    expect(llamadas.every((l) => l.url.searchParams.get("filter") === FILTRO_PUBLICAS)).toBe(true);
    expect(llamadas[0].url.searchParams.get("slug")).toBe("green-alliance-coop");
    expect(llamadas[0].url.searchParams.get("projectId")).toBe("green-alliance");
    expect(r.incluyePrivadas).toBe(false);
    const siete = r.periodos[7];
    expect(siete.desde).toBe("2026-12-09");
    expect(siete.hasta).toBe("2026-12-15");
    expect(siete.vistas).toBe(120);
    expect(siete.visitantes).toBe(40);
    expect(siete.porDia).toHaveLength(7);
    expect(siete.porDia.find((d) => d.dia === "2026-12-14")?.vistas).toBe(30);
    expect(siete.paginas.map((p) => p.etiqueta)).toEqual(["Inicio", "Afiliación"]);
    // Los dos Instagram se juntan.
    expect(siete.origenes.find((o) => o.etiqueta === "Instagram")?.visitantes).toBe(8);
    expect(siete.dispositivos[0].etiqueta).toBe("Celular");
    expect(siete.paises[0].etiqueta).toBe("Colombia");
    expect(r.periodos[30].porDia).toHaveLength(30);
  });

  it("Analytics apagado en Vercel", async () => {
    const { f } = fetchFalso(() => ({ status: 400, body: { error: { code: "web_analytics_not_enabled" } } }));
    expect(await cargarVisitas({ VERCEL_ANALYTICS_TOKEN: "tok" }, f, AHORA)).toEqual({ estado: "sin_analytics" });
  });

  it("token sin acceso", async () => {
    const { f } = fetchFalso(() => ({ status: 403, body: { error: { code: "forbidden" } } }));
    expect(await cargarVisitas({ VERCEL_ANALYTICS_TOKEN: "tok" }, f, AHORA)).toEqual({ estado: "sin_permiso" });
  });

  it("si Vercel no acepta el filtro, muestra todas las páginas y lo dice", async () => {
    const { f } = fetchFalso((u) => (u.searchParams.has("filter") ? { status: 400, body: { error: { code: "bad_request" } } } : respuestaOk(u)));
    const r = await cargarVisitas({ VERCEL_ANALYTICS_TOKEN: "tok" }, f, AHORA);
    expect(r.estado).toBe("ok");
    expect(r.estado === "ok" && r.incluyePrivadas).toBe(true);
  });

  it("equipo por team_ y proyecto por variable", async () => {
    const { f, llamadas } = fetchFalso(respuestaOk);
    await cargarVisitas({ VERCEL_ANALYTICS_TOKEN: "tok", VERCEL_ANALYTICS_EQUIPO: "team_abc", VERCEL_ANALYTICS_PROYECTO: "prj_1" }, f, AHORA);
    expect(llamadas[0].url.searchParams.get("teamId")).toBe("team_abc");
    expect(llamadas[0].url.searchParams.has("slug")).toBe(false);
    expect(llamadas[0].url.searchParams.get("projectId")).toBe("prj_1");
  });

  it("nombres en español", () => {
    expect(nombrePagina("/afiliacion/")).toBe("Afiliación");
    expect(nombreOrigen("www.google.com.co")).toBe("Google");
    expect(nombreOrigen("")).toBe("Directo o QR");
    expect(nombreOrigen("wa.me")).toBe("WhatsApp");
    expect(fechaBogota(new Date("2026-12-16T03:00:00Z"))).toBe("2026-12-15");
    expect(serieDias([], "2026-12-01", 3).map((d) => d.dia)).toEqual(["2026-12-01", "2026-12-02", "2026-12-03"]);
    expect(agrupar([{ deviceType: "x", pageviews: 0, visitors: 0 }], "deviceType", (v) => v, 5)).toEqual([]);
  });
});
