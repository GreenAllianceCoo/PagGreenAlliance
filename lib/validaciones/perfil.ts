import { z } from "zod";
import { esquemaCelular } from "./comunes";
import { cuentaNominaResuelta, reglasCuentaNomina } from "./afiliacion";

/** «Mis datos» en /cuenta: el celular. */
export const esquemaTelefono = z.object({ telefono: esquemaCelular });

/**
 * «Cambiar cuenta bancaria» en /cuenta/perfil (migración 20261215000000): mismas
 * reglas en cascada que la afiliación (entidad → tipo → número). La base
 * vuelve a validar en cambiar_mi_cuenta_nomina().
 */
export const esquemaCambioCuenta = z
  .object({
    nomina_entidad: z.string().trim(),
    nomina_entidad_otra: z.string().transform((v) => v.trim().replace(/\s+/g, " ")),
    nomina_tipo: z.string().trim(),
    nomina_numero: z.string().transform((v) => v.replace(/[\s.\-]/g, "")),
  })
  .superRefine((datos, z4) => reglasCuentaNomina(datos, z4))
  .transform((datos) => cuentaNominaResuelta(datos));

export type CampoCambioCuenta = "nomina_entidad" | "nomina_entidad_otra" | "nomina_tipo" | "nomina_numero";
