// Buscador Ctrl+K del admin (función 4 del plan aprobado): funciones puras
// para filtrar secciones y leer los resultados de `admin_buscar()` (migración 20261209100000).
import type { RolPanel } from "@/lib/admin/servidor";
import { seccionesDelRol } from "@/components/admin/secciones";

export type TipoResultado = "seccion" | "asociado" | "afiliacion" | "equipo" | "convenio";

export type ResultadoBusqueda = {
  tipo: TipoResultado;
  id: string;
  titulo: string;
  detalle: string;
  href: string;
};

export const NOMBRE_GRUPO: Record<TipoResultado, string> = {
  seccion: "Ir a",
  asociado: "Asociados",
  afiliacion: "Solicitudes de afiliación",
  equipo: "Equipo",
  convenio: "Convenios",
};

/** Minúsculas y sin tildes, para comparar como lo hace la base. */
export function normalizar(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();
}

/** Palabras extra para encontrar cada sección por lo que hace, no solo por su nombre. */
const PALABRAS: Record<string, string> = {
  "/admin": "inicio resumen tablero graficas cifras",
  "/admin/afiliaciones": "solicitudes nuevos afiliar",
  "/admin/creditos": "prestamos desembolsos solicitudes",
  "/admin/asociados": "clientes proceso ejecutivo embargo",
  "/admin/asesores": "equipo secretaria comisiones",
  "/admin/alertas": "retiro renovacion",
  "/admin/convenios": "empresas aliados descuentos",
  "/admin/sorteo": "rifa boletas ganador",
  "/admin/referidos": "bonos codigos invitar",
  "/admin/plataforma": "pausar avisos ingreso",
  "/admin/historial": "quien hizo actividad equipo",
  "/admin/cambios": "datos antes despues asociados",
  "/admin/demo": "demostracion simulador",
  "/admin/perfil": "mi perfil foto carne",
  "/admin/registro": "auditoria tasas configuracion descargas",
  "/admin/convenios/publicaciones": "publicaciones promociones",
};

/** Secciones que puede ver el rol (las del menú, más dos páginas internas del admin). */
export function seccionesBuscables(rol: RolPanel): ResultadoBusqueda[] {
  const base = seccionesDelRol(rol).map((s) => ({ href: s.href as string, etiqueta: s.etiqueta as string }));
  const extra = rol === "admin"
    ? [
        { href: "/admin/registro", etiqueta: "Registro de cambios" },
        { href: "/admin/convenios/publicaciones", etiqueta: "Publicaciones de convenios" },
      ]
    : [];
  return [...base, ...extra].map((s) => ({ tipo: "seccion", id: s.href, titulo: s.etiqueta, detalle: "Sección del panel", href: s.href }));
}

/** Filtra las secciones por nombre o por sus palabras (todas las palabras del texto deben aparecer). */
export function filtrarSecciones(secciones: ResultadoBusqueda[], texto: string): ResultadoBusqueda[] {
  const palabras = normalizar(texto).split(/\s+/).filter(Boolean);
  if (!palabras.length) return secciones;
  return secciones.filter((s) => {
    const campo = normalizar(`${s.titulo} ${PALABRAS[s.href] ?? ""}`);
    return palabras.every((p) => campo.includes(p));
  });
}

const TIPOS_BASE: readonly TipoResultado[] = ["asociado", "afiliacion", "equipo", "convenio"];

/** Lee el jsonb de la RPC. Descarta lo raro y cualquier enlace que no sea del admin. */
export function normalizarResultados(crudo: unknown): ResultadoBusqueda[] {
  if (!Array.isArray(crudo)) return [];
  const salida: ResultadoBusqueda[] = [];
  for (const f of crudo) {
    if (!f || typeof f !== "object") continue;
    const r = f as Record<string, unknown>;
    if (!TIPOS_BASE.includes(r.tipo as TipoResultado)) continue;
    if (typeof r.href !== "string" || !/^\/admin(\/[\w-]+)*$/.test(r.href)) continue;
    salida.push({
      tipo: r.tipo as TipoResultado,
      id: String(r.id ?? r.href),
      titulo: typeof r.titulo === "string" ? r.titulo : "Sin nombre",
      detalle: typeof r.detalle === "string" ? r.detalle : "",
      href: r.href,
    });
  }
  return salida;
}

/** Agrupa en el orden de la ventana: secciones primero, luego cada tipo. */
export function agrupar(resultados: ResultadoBusqueda[]): { tipo: TipoResultado; items: ResultadoBusqueda[] }[] {
  const orden: TipoResultado[] = ["seccion", ...TIPOS_BASE];
  return orden
    .map((tipo) => ({ tipo, items: resultados.filter((r) => r.tipo === tipo) }))
    .filter((g) => g.items.length > 0);
}

/** Atajo que se muestra según el sistema: «⌘ K» en Mac/iPad, «Ctrl K» en el resto. */
export function textoAtajo(plataforma: string | undefined): string {
  return /mac|iphone|ipad|ipod/i.test(plataforma ?? "") ? "⌘ K" : "Ctrl K";
}
