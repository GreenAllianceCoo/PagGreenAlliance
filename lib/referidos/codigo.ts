/**
 * Códigos de referido (migración 20261202000000_codigos_referido.sql).
 * Reglas decididas por Sebas el 2026-12-02:
 *  - aleatorio de 6 caracteres sin O, 0, I ni 1 (lo genera la base);
 *  - personalizable UNA vez: 4 a 12 letras o números, sin distinguir
 *    mayúsculas, sin palabras ofensivas ni reservadas;
 *  - al personalizarlo, el código anterior deja de funcionar.
 *
 * La base es la que decide (personalizar_codigo_referido); esto es para
 * avisar en el navegador antes de enviar. PALABRAS_BLOQUEADAS y RESERVADOS
 * deben coincidir con public.codigo_referido_bloqueado() (lo revisa
 * tests/unit/referidos.test.ts).
 */

export const LARGO_MINIMO_CODIGO = 4;
export const LARGO_MAXIMO_CODIGO = 12;

export const RESERVADOS = ["ADMIN", "ADMINISTRADOR", "SOPORTE", "GREENALLIANCE", "COOPERATIVA", "ASESOR"] as const;

export const PALABRAS_BLOQUEADAS = [
  "PUTA", "PUTO", "MIERDA", "MALPARID", "GONORREA", "VERGA", "PIROBO", "PIROBA",
  "MARICA", "MARICO", "PENDEJ", "CULO", "CULIAO", "HPTA", "HIJUEPUTA", "HUEVON",
  "GUEVON", "IMBECIL", "ESTUPID", "IDIOTA", "PERRA", "ZORRA", "SEXO", "PORNO",
  "NAZI", "NARCO", "COCAINA", "MARIHUANA",
] as const;

/** Mayúsculas, sin espacios, puntos, guiones ni guion bajo (igual que normalizar_codigo_referido). */
export function normalizarCodigoReferido(valor: string): string {
  return valor.replace(/[\s.\-_]/g, "").toUpperCase();
}

export function formatoCodigoValido(codigo: string): boolean {
  return /^[A-Z0-9]{4,12}$/.test(codigo);
}

/** Números que se usan en lugar de letras (0→O, 1→I, 3→E, 4→A, 5→S, 7→T, 8→B). */
function sinNumerosDisfrazados(codigo: string): string {
  const mapa: Record<string, string> = { "0": "O", "1": "I", "3": "E", "4": "A", "5": "S", "7": "T", "8": "B" };
  return codigo.replace(/[0134578]/g, (d) => mapa[d]);
}

export function codigoBloqueado(codigo: string): boolean {
  if ((RESERVADOS as readonly string[]).includes(codigo)) return true;
  const disfrazado = sinNumerosDisfrazados(codigo);
  return PALABRAS_BLOQUEADAS.some((p) => codigo.includes(p) || disfrazado.includes(p));
}

/** Resultado de public.personalizar_codigo_referido(). */
export type ResultadoPersonalizar =
  | "ok"
  | "sin_permiso"
  | "ya_personalizado"
  | "formato"
  | "no_permitido"
  | "ocupado"
  | "igual";

export const MENSAJES_PERSONALIZAR: Record<Exclude<ResultadoPersonalizar, "ok">, string> = {
  sin_permiso: "Tu cuenta no puede tener código de referido en este momento.",
  ya_personalizado: "Ya personalizaste tu código. Solo se puede cambiar una vez.",
  formato: "Usa de 4 a 12 letras o números, sin espacios ni tildes.",
  no_permitido: "Ese código no está permitido. Prueba con otro.",
  ocupado: "Ese código ya lo tiene otro afiliado. Prueba con otro.",
  igual: "Ese ya es tu código. Escribe uno distinto.",
};

/** Revisión previa en el navegador: null si se puede enviar, o el mensaje. */
export function revisarCodigoPersonalizado(valor: string): string | null {
  const codigo = normalizarCodigoReferido(valor);
  if (!formatoCodigoValido(codigo)) return MENSAJES_PERSONALIZAR.formato;
  if (codigoBloqueado(codigo)) return MENSAJES_PERSONALIZAR.no_permitido;
  return null;
}

/** «$500.000» */
export function formatearPesos(monto: number): string {
  return `$${new Intl.NumberFormat("es-CO", { maximumFractionDigits: 0 }).format(monto)}`;
}

/** Ruta pública de los términos y condiciones del programa. */
export const RUTA_TERMINOS_REFERIDOS = "/terminos-referidos";

/** Enlace de registro con el código ya escrito (lo comparte el asociado). */
export function rutaAfiliacionConCodigo(codigo: string): string {
  return `/afiliacion?ref=${encodeURIComponent(codigo)}`;
}
