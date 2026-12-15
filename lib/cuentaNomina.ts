import { NOMBRE_TIPO_CUENTA, type TipoCuentaNomina } from "@/lib/afiliacion/entidades";

/**
 * Resumen de la cuenta de nómina para mostrarla sin el número completo
 * («Bancolombia · Ahorros · terminada en 5678»). Puro: cliente y servidor.
 */
export type ResumenCuentaNomina = {
  entidad: string;
  /** «Ahorros», «Corriente» o «Depósito electrónico». */
  tipoTexto: string;
  /** Últimos 4 dígitos. */
  terminacion: string;
};

export function resumenCuentaNomina(fila: {
  nomina_entidad?: string | null;
  nomina_tipo?: string | null;
  nomina_numero?: string | null;
}): ResumenCuentaNomina | null {
  const entidad = (fila.nomina_entidad ?? "").trim();
  const numero = (fila.nomina_numero ?? "").replace(/\D/g, "");
  if (!entidad || !numero) return null;
  const tipo = fila.nomina_tipo as TipoCuentaNomina | null | undefined;
  return {
    entidad,
    tipoTexto: (tipo && NOMBRE_TIPO_CUENTA[tipo]) || "",
    terminacion: numero.slice(-4),
  };
}

/** «Bancolombia · Ahorros · terminada en 5678». */
export function textoCuentaNomina(r: ResumenCuentaNomina): string {
  return [r.entidad, r.tipoTexto, `terminada en ${r.terminacion}`].filter(Boolean).join(" · ");
}
