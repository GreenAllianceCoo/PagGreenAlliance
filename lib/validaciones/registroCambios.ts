import { z } from "zod";

/** Filas por página del «Registro de cambios». */
export const FILAS_REGISTRO = 25;

/** Tablas que llena el disparador registrar_cambio() (migración 20261204200000). */
export const TABLAS_REGISTRO = [
  "convenios",
  "convenio_cuentas",
  "grados_credito",
  "grados",
  "configuracion_plataforma",
  "avisos_asociados",
  "configuracion_referidos",
  "codigos_referido",
  // Pago del mes de cada asociado (migración 20261211000000).
  "pagos_mes",
  // Metas del mes del Resumen (migración 20261211400000).
  "metas_mensuales",
  // No es una tabla: cada descarga de una lista del admin (migración 20261205200000).
  "exportaciones",
] as const;

export type TablaRegistro = (typeof TABLAS_REGISTRO)[number];

const fechaOpcional = z
  .string()
  .trim()
  .regex(/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/)
  .refine((v) => !Number.isNaN(Date.parse(`${v}T00:00:00Z`)) && new Date(`${v}T00:00:00Z`).toISOString().startsWith(v))
  .optional()
  .catch(undefined);

/**
 * Filtros de /admin/registro (vienen de la URL, así que NUNCA fallan: un valor
 * inválido se ignora). `seccion` es una de TABLAS_REGISTRO; `persona` el id de un
 * perfil; las fechas son días de Colombia (AAAA-MM-DD), ambas incluidas; `pagina`
 * empieza en 1. Si «desde» es posterior a «hasta», se intercambian.
 */
export const esquemaFiltrosRegistro = z
  .object({
    seccion: z.enum(TABLAS_REGISTRO).optional().catch(undefined),
    persona: z.uuid().optional().catch(undefined),
    desde: fechaOpcional,
    hasta: fechaOpcional,
    pagina: z.coerce.number().int().min(1).max(10_000).optional().catch(undefined),
  })
  .transform((f) => {
    const [desde, hasta] = f.desde && f.hasta && f.desde > f.hasta ? [f.hasta, f.desde] : [f.desde, f.hasta];
    return { seccion: f.seccion, persona: f.persona, desde, hasta, pagina: f.pagina ?? 1 };
  });

export type FiltrosRegistro = z.output<typeof esquemaFiltrosRegistro>;
