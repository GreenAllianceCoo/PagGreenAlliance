/**
 * «Pago del mes» de cada asociado (pedido de Sebas, 11-dic-2026). Funciones
 * puras (sin Supabase), las usan el formulario del admin (vista previa), el
 * servidor (fecha de entrega) y las pruebas.
 *
 * Cálculo: del valor que se recibe por el desprendible se descuentan primero
 * $ 120.000 del banco y, de lo que queda, el 30 % de la cooperativa. Lo que
 * sobra es lo que recibe el asociado. La base guarda los dos parámetros en cada
 * pago (descuento_banco, porcentaje_cooperativa) y calcula el resto con
 * columnas generadas, con el MISMO redondeo que `calcularPagoMes()`.
 *
 * Fecha de entrega: el 3.er día hábil contando el día del registro como día 1
 * (decisión de Sebas, 11-dic-2026), sin sábados, domingos ni festivos de
 * Colombia (Ley 51 de 1983). Si se registra en un día no hábil, el día 1 es el
 * siguiente día hábil.
 */
import type { FechaISO } from "./fechas";

/** Lo que cobra el banco por cada pago. */
export const DESCUENTO_BANCO = 120_000;
/** Porcentaje que se queda la cooperativa, sobre lo que queda después del banco. */
export const PORCENTAJE_COOPERATIVA = 30;
/** Días hábiles entre el aviso y la entrega del dinero. */
export const DIAS_HABILES_ENTREGA = 3;
/** Tope del valor recibido (igual que pagos_mes_monto_chk). */
export const MONTO_MAXIMO_PAGO_MES = 100_000_000;

export type CalculoPagoMes = {
  montoRecibido: number;
  descuentoBanco: number;
  /** Lo que queda después del banco (base del 30 %). */
  baseCooperativa: number;
  descuentoCooperativa: number;
  /** Lo que recibe el asociado. */
  valorAsociado: number;
};

/**
 * 1.000.000 → banco 120.000, base 880.000, cooperativa 264.000, asociado 616.000.
 * El valor del asociado se redondea al peso (la cooperativa se queda la diferencia),
 * igual que `round((monto - banco) * (100 - porcentaje) / 100.0)` en la base.
 */
export function calcularPagoMes(
  montoRecibido: number,
  descuentoBanco: number = DESCUENTO_BANCO,
  porcentajeCooperativa: number = PORCENTAJE_COOPERATIVA,
): CalculoPagoMes {
  const baseCooperativa = Math.max(montoRecibido - descuentoBanco, 0);
  // Postgres round() redondea .5 hacia arriba en positivos, igual que Math.round.
  const valorAsociado = Math.round((baseCooperativa * (100 - porcentajeCooperativa)) / 100);
  return {
    montoRecibido,
    descuentoBanco,
    baseCooperativa,
    descuentoCooperativa: baseCooperativa - valorAsociado,
    valorAsociado,
  };
}

// ------------------------------------------------------------------ fechas

function aISO(fecha: Date): FechaISO {
  return fecha.toISOString().slice(0, 10);
}

function fechaUTC(anio: number, mes: number, dia: number): Date {
  return new Date(Date.UTC(anio, mes - 1, dia));
}

function sumarDias(fecha: Date, dias: number): Date {
  return new Date(fecha.getTime() + dias * 86_400_000);
}

/** Domingo de Pascua (algoritmo de Meeus/Jones/Butcher, calendario gregoriano). */
export function domingoDePascua(anio: number): FechaISO {
  const a = anio % 19;
  const b = Math.floor(anio / 100);
  const c = anio % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31);
  const dia = ((h + l - 7 * m + 114) % 31) + 1;
  return aISO(fechaUTC(anio, mes, dia));
}

/** Ley Emiliani: si no cae lunes, el festivo pasa al lunes siguiente. */
function alLunes(fecha: Date): Date {
  const dia = fecha.getUTCDay(); // 0 = domingo, 1 = lunes
  return dia === 1 ? fecha : sumarDias(fecha, (8 - dia) % 7);
}

const cacheFestivos = new Map<number, Set<FechaISO>>();

/** Festivos de Colombia de un año (18 días), ya trasladados al lunes cuando corresponde. */
export function festivosColombia(anio: number): Set<FechaISO> {
  const guardado = cacheFestivos.get(anio);
  if (guardado) return guardado;
  const pascua = new Date(`${domingoDePascua(anio)}T00:00:00Z`);
  const fechas: Date[] = [
    // Fijos (no se trasladan).
    fechaUTC(anio, 1, 1), // Año Nuevo
    fechaUTC(anio, 5, 1), // Día del Trabajo
    fechaUTC(anio, 7, 20), // Independencia
    fechaUTC(anio, 8, 7), // Batalla de Boyacá
    fechaUTC(anio, 12, 8), // Inmaculada Concepción
    fechaUTC(anio, 12, 25), // Navidad
    // Semana Santa (no se trasladan).
    sumarDias(pascua, -3), // Jueves Santo
    sumarDias(pascua, -2), // Viernes Santo
    // Ley Emiliani: pasan al lunes siguiente.
    alLunes(fechaUTC(anio, 1, 6)), // Reyes Magos
    alLunes(fechaUTC(anio, 3, 19)), // San José
    alLunes(fechaUTC(anio, 6, 29)), // San Pedro y San Pablo
    alLunes(fechaUTC(anio, 8, 15)), // Asunción de la Virgen
    alLunes(fechaUTC(anio, 10, 12)), // Día de la Raza
    alLunes(fechaUTC(anio, 11, 1)), // Todos los Santos
    alLunes(fechaUTC(anio, 11, 11)), // Independencia de Cartagena
    alLunes(sumarDias(pascua, 39)), // Ascensión del Señor
    alLunes(sumarDias(pascua, 60)), // Corpus Christi
    alLunes(sumarDias(pascua, 68)), // Sagrado Corazón
  ];
  const conjunto = new Set(fechas.map(aISO));
  cacheFestivos.set(anio, conjunto);
  return conjunto;
}

/** true de lunes a viernes, si no es festivo en Colombia. */
export function esDiaHabil(fecha: FechaISO): boolean {
  const d = new Date(`${fecha}T00:00:00Z`);
  const dia = d.getUTCDay();
  if (dia === 0 || dia === 6) return false;
  return !festivosColombia(d.getUTCFullYear()).has(fecha);
}

/**
 * El N-ésimo día hábil DESPUÉS de `desde` (el día del aviso no cuenta, sea o no hábil).
 * Viernes 11-dic-2026 + 3 → lunes 14 (1), martes 15 (2), miércoles 16 (3).
 */
export function sumarDiasHabiles(desde: FechaISO, dias: number): FechaISO {
  let fecha = new Date(`${desde}T00:00:00Z`);
  let contados = 0;
  while (contados < dias) {
    fecha = sumarDias(fecha, 1);
    if (esDiaHabil(aISO(fecha))) contados += 1;
  }
  return aISO(fecha);
}

/**
 * Fecha en que el asociado recibe el dinero si el aviso se da `fechaAviso`.
 * El día del aviso cuenta como día 1 si es hábil: viernes 11-dic-2026 (1),
 * lunes 14 (2), martes 15 (3) → martes 15.
 */
export function fechaEntregaPago(fechaAviso: FechaISO): FechaISO {
  const yaCuenta = esDiaHabil(fechaAviso) ? 1 : 0;
  return sumarDiasHabiles(fechaAviso, DIAS_HABILES_ENTREGA - yaCuenta);
}

// ------------------------------------------------------------------ meses

const NOMBRES_MES = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
] as const;

/** «2026-12» → true. */
export function esMesISO(texto: string): boolean {
  const m = /^(\d{4})-(\d{2})$/.exec(texto);
  if (!m) return false;
  const anio = Number(m[1]);
  const mes = Number(m[2]);
  return anio >= 2024 && anio <= 2100 && mes >= 1 && mes <= 12;
}

/** «2026-12» o «2026-12-01» → «Diciembre de 2026». */
export function nombreMes(mes: string): string {
  const [anio, numero] = mes.split("-").map(Number);
  const nombre = NOMBRES_MES[numero - 1] ?? "";
  return `${nombre.charAt(0).toUpperCase()}${nombre.slice(1)} de ${anio}`;
}

/** Mes de una fecha: «2026-12-11» → «2026-12». */
export function mesDeFecha(fecha: FechaISO): string {
  return fecha.slice(0, 7);
}

/** Mes anterior / siguiente: «2026-01», -1 → «2025-12». */
export function moverMes(mes: string, delta: number): string {
  const [anio, numero] = mes.split("-").map(Number);
  const total = anio * 12 + (numero - 1) + delta;
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, "0")}`;
}

/**
 * Meses que el admin puede elegir para un pago: del mes siguiente hacia atrás,
 * 13 en total (el desprendible puede llegar tarde o adelantado).
 */
export function mesesParaElegir(hoy: FechaISO): { valor: string; etiqueta: string }[] {
  const actual = mesDeFecha(hoy);
  return Array.from({ length: 13 }, (_, i) => {
    const valor = moverMes(actual, 1 - i);
    return { valor, etiqueta: nombreMes(valor) };
  });
}

/** Un pago del mes como lo ve el admin (lib/admin/pagosMes.ts). */
export type PagoMesAdmin = {
  id: string;
  asociadoId: string;
  /** «2026-12». */
  mes: string;
  montoRecibido: number;
  descuentoBanco: number;
  porcentajeCooperativa: number;
  descuentoCooperativa: number;
  valorAsociado: number;
  fechaAviso: FechaISO;
  fechaEntrega: FechaISO;
  nota: string | null;
  registradoPor: string | null;
  corregidoPor: string | null;
};

/** Lo que ve el asociado (public.mis_pagos_mes()): nunca el valor del desprendible ni los descuentos. */
export type PagoMesAsociado = { mes: string; valorAsociado: number; fechaEntrega: FechaISO };

/** «miércoles 16 de diciembre de 2026» (fecha de calendario, sin correrla de día). */
export function formatearFechaConDia(fecha: FechaISO): string {
  return new Date(`${fecha}T00:00:00Z`).toLocaleDateString("es-CO", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).replace(",", "");
}
