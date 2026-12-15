// «Visitas a la página» en el Resumen del admin (dic-2026).
// Lee Vercel Web Analytics con su API oficial
// (GET https://api.vercel.com/v1/query/web-analytics/visits/{count,aggregate}).
// El token vive SOLO en el servidor (VERCEL_ANALYTICS_TOKEN, panel de Vercel);
// nunca va al navegador ni al repositorio. Solo cifras agregadas: la API no
// entrega datos personales y aquí no se guarda nada.
// Sin `server-only` a propósito: se prueba sin red pasando un `fetch` falso.
// Quien la llama (components/admin/VisitasSitioServidor.tsx) sí es solo servidor.

export const PERIODOS_VISITAS = [7, 30] as const;
export type DiasVisitas = (typeof PERIODOS_VISITAS)[number];

export type FilaVisitas = { clave: string; etiqueta: string; vistas: number; visitantes: number };
export type DiaVisitas = { dia: string; vistas: number; visitantes: number };

export type PeriodoVisitas = {
  dias: DiasVisitas;
  desde: string;
  hasta: string;
  vistas: number;
  visitantes: number;
  porDia: DiaVisitas[];
  paginas: FilaVisitas[];
  origenes: FilaVisitas[];
  dispositivos: FilaVisitas[];
  paises: FilaVisitas[];
};

export type ResultadoVisitas =
  | {
      estado: "ok";
      periodos: Record<DiasVisitas, PeriodoVisitas>;
      /** true si Vercel no aceptó el filtro y las cifras incluyen /admin, /cuenta y /asesor. */
      incluyePrivadas: boolean;
    }
  /** Falta VERCEL_ANALYTICS_TOKEN en Vercel. */
  | { estado: "sin_token" }
  /** El proyecto no tiene Web Analytics prendido. */
  | { estado: "sin_analytics" }
  /** El token no sirve (vencido, sin acceso al equipo) o falló la red. */
  | { estado: "sin_permiso" }
  | { estado: "error" };

type Entorno = Record<string, string | undefined>;
type Fetch = typeof fetch;

const API = "https://api.vercel.com/v1/query/web-analytics/visits";
/** Equipo y proyecto de producción (www.greenallianceco.com). Se pueden cambiar por variables. */
const EQUIPO_POR_DEFECTO = "green-alliance-coop";
const PROYECTO_POR_DEFECTO = "green-alliance";
/** Vercel actualiza las cifras en minutos; 15 min evita llamar la API en cada visita al Resumen. */
export const MINUTOS_CACHE = 15;

/**
 * Las páginas internas no son «visitas a la página»: el equipo entra al admin
 * muchas veces al día y los asociados a su cuenta. Se excluyen en Vercel.
 */
export const FILTRO_PUBLICAS =
  "not (startswith(requestPath, '/admin') or startswith(requestPath, '/cuenta') or startswith(requestPath, '/asesor'))";

class ErrorVercel extends Error {
  constructor(
    public estado: number,
    public codigo: string,
  ) {
    super(`Vercel ${estado} ${codigo}`);
  }
}

/** 'AAAA-MM-DD' de hoy en Bogotá menos `atras` días. */
export function fechaBogota(ahora: Date, atras = 0): string {
  const d = new Date(ahora.getTime() - 5 * 3600_000 - atras * 86_400_000);
  return d.toISOString().slice(0, 10);
}

function numero(v: unknown): number {
  const n = typeof v === "number" ? v : typeof v === "string" ? Number(v) : NaN;
  return Number.isFinite(n) && n > 0 ? n : 0;
}

/** Las filas de Vercel traen las cifras como `pageviews` y `visitors` (a veces `count`). */
function cifras(fila: Record<string, unknown>): { vistas: number; visitantes: number } {
  return { vistas: numero(fila.pageviews ?? fila.count ?? fila.total), visitantes: numero(fila.visitors ?? fila.devices) };
}

// ---- Nombres en español -----------------------------------------------------

const PAGINAS: Record<string, string> = {
  "/": "Inicio",
  "/afiliacion": "Afiliación",
  "/afiliacion/estado": "¿Cómo va mi solicitud?",
  "/ingresar": "Ingresar",
  "/quienes-somos": "Quiénes somos",
  "/politica-de-datos": "Política de datos",
  "/terminos-referidos": "Términos de referidos",
  "/verificar": "Verificar carné",
};

export function nombrePagina(ruta: string): string {
  if (!ruta) return "(sin ruta)";
  const limpia = ruta.length > 1 ? ruta.replace(/\/+$/, "") : ruta;
  if (PAGINAS[limpia]) return PAGINAS[limpia];
  if (limpia.startsWith("/convenio")) return limpia === "/convenios" ? "Convenios" : "Un convenio";
  if (limpia.startsWith("/verificar/")) return "Verificar carné";
  return limpia;
}

const ORIGENES: [RegExp, string][] = [
  [/(^|\.)google\./, "Google"],
  [/(^|\.)instagram\.com$/, "Instagram"],
  [/(^|\.)facebook\.com$|(^|\.)fb\.(com|me)$/, "Facebook"],
  [/(^|\.)whatsapp\.(com|net)$|^wa\.me$/, "WhatsApp"],
  [/(^|\.)tiktok\.com$/, "TikTok"],
  [/^t\.co$|(^|\.)x\.com$|(^|\.)twitter\.com$/, "X (Twitter)"],
  [/(^|\.)linkedin\.com$|^lnkd\.in$/, "LinkedIn"],
  [/(^|\.)youtube\.com$|^youtu\.be$/, "YouTube"],
  [/(^|\.)bing\.com$/, "Bing"],
  [/(^|\.)greenallianceco\.com$/, "La misma página"],
];

export function nombreOrigen(host: string): string {
  const h = (host || "").toLowerCase().replace(/^www\./, "");
  if (!h) return "Directo o QR";
  for (const [re, nombre] of ORIGENES) if (re.test(h)) return nombre;
  return h;
}

const DISPOSITIVOS: Record<string, string> = { mobile: "Celular", desktop: "Computador", tablet: "Tableta" };
export function nombreDispositivo(tipo: string): string {
  return DISPOSITIVOS[(tipo || "").toLowerCase()] ?? (tipo || "Otro");
}

const nombresPais = (() => {
  try {
    return new Intl.DisplayNames(["es"], { type: "region" });
  } catch {
    return null;
  }
})();
export function nombrePais(codigo: string): string {
  if (!codigo) return "Sin dato";
  try {
    return nombresPais?.of(codigo.toUpperCase()) ?? codigo;
  } catch {
    return codigo;
  }
}

/** Junta las filas que quedan con el mismo nombre (p. ej. l.instagram.com e instagram.com). */
export function agrupar(filas: Record<string, unknown>[], campo: string, nombre: (v: string) => string, limite: number): FilaVisitas[] {
  const mapa = new Map<string, FilaVisitas>();
  for (const fila of filas) {
    const clave = typeof fila[campo] === "string" ? (fila[campo] as string) : "";
    const etiqueta = nombre(clave);
    const { vistas, visitantes } = cifras(fila);
    const previa = mapa.get(etiqueta);
    if (previa) {
      previa.vistas += vistas;
      previa.visitantes += visitantes;
    } else {
      mapa.set(etiqueta, { clave, etiqueta, vistas, visitantes });
    }
  }
  return [...mapa.values()]
    .filter((f) => f.vistas > 0 || f.visitantes > 0)
    .sort((a, b) => b.visitantes - a.visitantes || b.vistas - a.vistas)
    .slice(0, limite);
}

/** Una fila por día del periodo (los días sin visitas quedan en 0). */
export function serieDias(filas: Record<string, unknown>[], desde: string, dias: number): DiaVisitas[] {
  const porDia = new Map<string, { vistas: number; visitantes: number }>();
  for (const fila of filas) {
    const t = fila.timestamp ?? fila.day;
    const dia = typeof t === "string" ? t.slice(0, 10) : t instanceof Date ? t.toISOString().slice(0, 10) : "";
    if (dia) porDia.set(dia, cifras(fila));
  }
  const inicio = new Date(`${desde}T00:00:00Z`).getTime();
  return Array.from({ length: dias }, (_, i) => {
    const dia = new Date(inicio + i * 86_400_000).toISOString().slice(0, 10);
    return { dia, ...(porDia.get(dia) ?? { vistas: 0, visitantes: 0 }) };
  });
}

// ---- Llamadas a Vercel --------------------------------------------------------

function alcance(entorno: Entorno): Record<string, string> {
  const equipo = entorno.VERCEL_ANALYTICS_EQUIPO?.trim() || EQUIPO_POR_DEFECTO;
  const proyecto = entorno.VERCEL_ANALYTICS_PROYECTO?.trim() || entorno.VERCEL_PROJECT_ID?.trim() || PROYECTO_POR_DEFECTO;
  return { projectId: proyecto, ...(equipo.startsWith("team_") ? { teamId: equipo } : { slug: equipo }) };
}

async function pedir(
  hacerFetch: Fetch,
  token: string,
  ruta: "count" | "aggregate",
  params: Record<string, string | number | undefined>,
): Promise<unknown> {
  const url = new URL(`${API}/${ruta}`);
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== "") url.searchParams.append(k, String(v));
  const res = await hacerFetch(url.toString(), {
    headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
    // Fechas por día: la misma URL sirve todo el día y se guarda MINUTOS_CACHE.
    next: { revalidate: MINUTOS_CACHE * 60 },
    signal: AbortSignal.timeout(8000),
  } as RequestInit);
  if (!res.ok) {
    let codigo = "";
    try {
      const cuerpo = (await res.json()) as { error?: { code?: string } };
      codigo = cuerpo?.error?.code ?? "";
    } catch {
      /* sin cuerpo JSON */
    }
    throw new ErrorVercel(res.status, codigo);
  }
  return res.json();
}

function filasDe(cuerpo: unknown): Record<string, unknown>[] {
  const data = (cuerpo as { data?: unknown })?.data;
  return Array.isArray(data) ? (data as Record<string, unknown>[]) : [];
}

async function cargarPeriodo(
  hacerFetch: Fetch,
  token: string,
  base: Record<string, string>,
  dias: DiasVisitas,
  ahora: Date,
  filtro: string | undefined,
): Promise<PeriodoVisitas> {
  const desde = fechaBogota(ahora, dias - 1);
  const hasta = fechaBogota(ahora);
  const comun = { ...base, since: desde, until: hasta, filter: filtro };
  const [total, porDia, paginas, origenes, dispositivos, paises] = await Promise.all([
    pedir(hacerFetch, token, "count", comun),
    pedir(hacerFetch, token, "aggregate", { ...comun, by: "day", limit: 100 }),
    pedir(hacerFetch, token, "aggregate", { ...comun, by: "requestPath", limit: 20 }),
    pedir(hacerFetch, token, "aggregate", { ...comun, by: "referrerHostname", limit: 20 }),
    pedir(hacerFetch, token, "aggregate", { ...comun, by: "deviceType", limit: 5 }),
    pedir(hacerFetch, token, "aggregate", { ...comun, by: "country", limit: 10 }),
  ]);
  const totales = cifras(((total as { data?: unknown })?.data ?? {}) as Record<string, unknown>);
  return {
    dias,
    desde,
    hasta,
    vistas: totales.vistas,
    visitantes: totales.visitantes,
    porDia: serieDias(filasDe(porDia), desde, dias),
    paginas: agrupar(filasDe(paginas), "requestPath", nombrePagina, 8),
    origenes: agrupar(filasDe(origenes), "referrerHostname", nombreOrigen, 6),
    dispositivos: agrupar(filasDe(dispositivos), "deviceType", nombreDispositivo, 3),
    paises: agrupar(filasDe(paises), "country", nombrePais, 5),
  };
}

async function cargarTodo(hacerFetch: Fetch, token: string, base: Record<string, string>, ahora: Date, filtro?: string) {
  const [siete, treinta] = await Promise.all(PERIODOS_VISITAS.map((d) => cargarPeriodo(hacerFetch, token, base, d, ahora, filtro)));
  return { 7: siete, 30: treinta } as Record<DiasVisitas, PeriodoVisitas>;
}

/**
 * Visitas de los últimos 7 y 30 días. Nunca lanza: cualquier falla llega como
 * un estado para que el Resumen siga funcionando sin este cuadro.
 */
export async function cargarVisitas(
  entorno: Entorno = process.env,
  hacerFetch: Fetch = fetch,
  ahora: Date = new Date(),
): Promise<ResultadoVisitas> {
  const token = entorno.VERCEL_ANALYTICS_TOKEN?.trim();
  if (!token) return { estado: "sin_token" };
  const base = alcance(entorno);
  try {
    try {
      return { estado: "ok", periodos: await cargarTodo(hacerFetch, token, base, ahora, FILTRO_PUBLICAS), incluyePrivadas: false };
    } catch (e) {
      // Si Vercel no entiende el filtro (400 que no sea «Analytics apagado»), se muestran todas las páginas.
      if (e instanceof ErrorVercel && e.estado === 400 && e.codigo !== "web_analytics_not_enabled") {
        return { estado: "ok", periodos: await cargarTodo(hacerFetch, token, base, ahora), incluyePrivadas: true };
      }
      throw e;
    }
  } catch (e) {
    if (e instanceof ErrorVercel) {
      if (e.codigo === "web_analytics_not_enabled") return { estado: "sin_analytics" };
      if (e.estado === 401 || e.estado === 403 || e.estado === 404) return { estado: "sin_permiso" };
    }
    console.error("[visitas] no se pudo leer Vercel Web Analytics", e instanceof Error ? e.message : e);
    return { estado: "error" };
  }
}
