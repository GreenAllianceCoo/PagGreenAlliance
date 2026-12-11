/**
 * Las 7 secciones del panel de administración (pieza 2d/3e–3h): mismo orden
 * en el menú lateral de escritorio, en las pestañas de celular y en el
 * encabezado propio de /admin/demo.
 */
export const SECCIONES = [
  // Pieza 3r (4.7): dashboard «Resumen de clientes» en /admin.
  { href: "/admin", etiqueta: "Resumen", clave: "resumen" },
  { href: "/admin/afiliaciones", etiqueta: "Afiliaciones", clave: "afiliaciones" },
  { href: "/admin/creditos", etiqueta: "Créditos", clave: "creditos" },
  // Pieza 3m: «Asociados» (proceso ejecutivo) y «Alertas» (retiro/renovación).
  { href: "/admin/asociados", etiqueta: "Asociados", clave: "asociados" },
  // Solo admin (11-dic): lo que se recibe de cada asociado por su desprendible y lo que se le entrega.
  { href: "/admin/pagos", etiqueta: "Pagos del mes", clave: "pagos" },
  { href: "/admin/asesores", etiqueta: "Asesores", clave: "asesores" },
  { href: "/admin/alertas", etiqueta: "Alertas", clave: "alertas" },
  { href: "/admin/convenios", etiqueta: "Convenios", clave: "convenios" },
  { href: "/admin/sorteo", etiqueta: "Sorteo", clave: "sorteo" },
  // Solo admin (2-dic): códigos de referido, avance de cada afiliado y bonos por revisar y pagar.
  { href: "/admin/referidos", etiqueta: "Referidos", clave: "referidos" },
  // Solo admin: pausar el ingreso de asociados y avisos para su próximo ingreso (18-oct).
  { href: "/admin/plataforma", etiqueta: "Plataforma", clave: "plataforma" },
  // Solo admin: lo que hizo cada admin y secretario (afiliaciones, procesos, roles, créditos).
  { href: "/admin/historial", etiqueta: "Historial", clave: "historial" },
  // Solo admin (8-nov): cada cambio en los asociados (datos con antes/después, fotos, proceso y sus PDF).
  { href: "/admin/cambios", etiqueta: "Cambios", clave: "cambios" },
  { href: "/admin/demo", etiqueta: "Demostración", clave: "demo" },
  // Admin y secretaría (4-dic): su carné, su foto y sus datos.
  { href: "/admin/perfil", etiqueta: "Mi perfil", clave: "perfil" },
] as const;

export type Seccion = (typeof SECCIONES)[number]["clave"];

/** Lo que ve un secretario en el menú: Créditos y Asociados en solo lectura, y su perfil (el servidor además rechaza el resto). */
export const SECCIONES_SECRETARIO: readonly Seccion[] = ["resumen", "afiliaciones", "creditos", "asociados", "perfil"];

/** Secciones que muestra el menú según el rol. */
export function seccionesDelRol(rol: "admin" | "secretario") {
  return rol === "secretario" ? SECCIONES.filter((s) => SECCIONES_SECRETARIO.includes(s.clave)) : SECCIONES;
}
