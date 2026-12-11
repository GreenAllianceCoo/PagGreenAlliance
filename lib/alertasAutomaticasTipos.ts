/**
 * Tipos de alertas automáticas (admin_alertas_automaticas(), migración
 * 20261212000000). Puro: sirve en cliente y servidor. El orden es el de la
 * bandeja.
 */
export const TIPOS_ALERTA_AUTOMATICA = [
  "entrega_pago",
  "sin_pago",
  "credito_pendiente",
  "afiliacion_pendiente",
  "fin_conteo",
  "cumpleanos",
] as const;
export type TipoAlertaAutomatica = (typeof TIPOS_ALERTA_AUTOMATICA)[number];

export const TITULO_ALERTA_AUTOMATICA: Record<TipoAlertaAutomatica, string> = {
  entrega_pago: "Pagos por entregar",
  sin_pago: "Sin pago este mes",
  credito_pendiente: "Créditos sin responder",
  afiliacion_pendiente: "Afiliaciones sin revisar",
  fin_conteo: "Conteo de 36 meses por terminar",
  cumpleanos: "Cumpleaños de la semana",
};

/** Las que se quitan con «Marcar atendida» (las otras desaparecen al revisar la solicitud). */
const ATENDIBLES: readonly TipoAlertaAutomatica[] = ["entrega_pago", "sin_pago", "fin_conteo", "cumpleanos"];

export function esTipoAtendible(tipo: TipoAlertaAutomatica): boolean {
  return ATENDIBLES.includes(tipo);
}

/** Misma regla que el check de alertas_auto_atendidas.clave. */
export const PATRON_CLAVE_ALERTA_AUTO = /^(sin_pago|entrega_pago|fin_conteo|cumpleanos):[0-9a-f-]{36}(:[0-9-]{4,10})?$/;
