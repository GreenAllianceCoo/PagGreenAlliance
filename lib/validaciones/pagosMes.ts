import { z } from "zod";
import { leerMontoPesos } from "@/lib/asesor/comisiones";
import { DESCUENTO_BANCO, esMesISO, MONTO_MAXIMO_PAGO_MES } from "@/lib/pagosMes";
import { textoDe } from "./comunes";

/** «Pago del mes» (migración 20261211000000): mismas reglas que pagos_mes_monto_chk y pagos_mes_nota_chk. */

const MENSAJE_MONTO = "Escribe el valor recibido en pesos, sin decimales.";
const MENSAJE_MINIMO = `El valor debe ser mayor a $ ${DESCUENTO_BANCO.toLocaleString("es-CO")} (lo que cobra el banco).`;
const MENSAJE_MAXIMO = `El valor no puede pasar de $ ${MONTO_MAXIMO_PAGO_MES.toLocaleString("es-CO")}.`;

const esquemaMonto = z.string().transform((v, ctx) => {
  const n = leerMontoPesos(v);
  if (n === null) {
    ctx.addIssue({ code: "custom", message: MENSAJE_MONTO });
    return z.NEVER;
  }
  if (n <= DESCUENTO_BANCO) {
    ctx.addIssue({ code: "custom", message: MENSAJE_MINIMO });
    return z.NEVER;
  }
  if (n > MONTO_MAXIMO_PAGO_MES) {
    ctx.addIssue({ code: "custom", message: MENSAJE_MAXIMO });
    return z.NEVER;
  }
  return n;
});

const esquemaNota = z
  .string()
  .transform((v) => v.trim().replace(/\s+/g, " "))
  .pipe(z.string().max(300, { error: "La nota puede tener hasta 300 caracteres." }))
  .transform((v) => (v === "" ? null : v));

export const esquemaRegistrarPagoMes = z.object({
  asociadoId: z.uuid({ error: "Asociado no válido." }),
  mes: z.string().refine(esMesISO, { error: "Elige el mes del pago." }),
  monto: esquemaMonto,
  nota: esquemaNota,
});
export type CampoRegistrarPagoMes = "asociadoId" | "mes" | "monto" | "nota";

export function leerFormularioPagoMes(formData: FormData) {
  return {
    asociadoId: textoDe(formData, "asociadoId"),
    mes: textoDe(formData, "mes"),
    monto: textoDe(formData, "monto"),
    nota: textoDe(formData, "nota"),
  };
}

export const esquemaCorregirPagoMes = z.object({
  pagoId: z.uuid({ error: "Pago no válido." }),
  monto: esquemaMonto,
  nota: esquemaNota,
});
export type CampoCorregirPagoMes = "pagoId" | "monto" | "nota";

export const esquemaBorrarPagoMes = z.object({ pagoId: z.uuid({ error: "Pago no válido." }) });
