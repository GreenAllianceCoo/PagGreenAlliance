import { z } from "zod";
import { CONCEPTOS_COMISION, esDiaDeCorte, leerMontoPesos, MONTO_MAXIMO_PAGO } from "@/lib/asesor/comisiones";

const MENSAJE_MONTO_TOPE = `El monto no puede pasar de $ ${MONTO_MAXIMO_PAGO.toLocaleString("es-CO")}.`;
import { MONTO_MAXIMO_EDICION, MONTO_MINIMO, PLAZO_MAXIMO_MESES, TOTAL_MAXIMO_EDICION } from "@/lib/credito";
import { diasEntre, esFechaISO, hoyBogota } from "@/lib/fechas";
import { ESTADOS_PROCESO } from "@/lib/procesoEjecutivo";
import { cuentaNominaResuelta, reglasCuentaNomina } from "./afiliacion";
import { esquemaCedula, esquemaCorreo, MENSAJES, normalizarCelular, textoDe } from "./comunes";
import { MAX_DESCRIPCION_PUBLICA } from "@/lib/equipo/fotos";
import { correoInstitucionalValido, MENSAJE_DOMINIO_INSTITUCIONAL } from "./dominiosInstitucionales";
import type { CodigoInstitucion } from "./instituciones";

export const TIPOS_CREDITO = ["cooperativa", "convenio"] as const;

/**
 * Esquemas del panel /admin. Mismo patrón que el resto del proyecto: un solo
 * esquema por acción, usado en la Server Action (no hay formularios de admin
 * en un cliente separado que necesite repetir la validación, pero se deja
 * aquí para que cualquier componente cliente lo reutilice si hace falta).
 */

// ---------------------------------------------------------------------------
// Afiliaciones
// ---------------------------------------------------------------------------

/** Estados a los que el admin puede mover una solicitud (sin «pendiente»: es el inicial). */
export const ESTADOS_AFILIACION_ADMIN = ["contactado", "rechazada"] as const;

export const esquemaCambiarEstadoAfiliacion = z.object({
  id: z.uuid({ error: "Falta el id de la solicitud." }),
  estado: z.enum(ESTADOS_AFILIACION_ADMIN, { error: "Elige un estado válido." }),
});

export const esquemaAprobarAfiliacion = z.object({
  id: z.uuid({ error: "Falta el id de la solicitud." }),
});

/**
 * «Asignar asesor» (P-96): la afiliación (por su id) y el asesor elegido
 * (perfil con rol asesor). El resto de las reglas (afiliación aprobada,
 * perfil sin asesor, asesor válido) se comprueban en el servidor, no aquí:
 * este esquema solo valida la forma de los dos ids.
 */
export const esquemaAsignarAsesor = z.object({
  id: z.uuid({ error: "Falta el id de la solicitud." }),
  asesorId: z.uuid({ error: "Elige un asesor." }),
});

// ---------------------------------------------------------------------------
// Solicitudes de crédito
// ---------------------------------------------------------------------------

const esquemaMotivoRechazo = z
  .string()
  .transform((v) => v.trim().replace(/\s+/g, " "))
  .pipe(
    z
      .string()
      .min(3, { error: "Escribe el motivo del rechazo (mínimo 3 caracteres)." })
      .max(500, { error: "El motivo puede tener máximo 500 caracteres." }),
  );

/** «Aprobar» / «Rechazar» de /admin/creditos (P-06: el motivo es obligatorio al rechazar). */
export const esquemaResolverCredito = z.discriminatedUnion("decision", [
  z.object({ id: z.uuid(), decision: z.literal("aprobado") }),
  z.object({ id: z.uuid(), decision: z.literal("rechazado"), motivo: esquemaMotivoRechazo }),
]);

/**
 * «Marcar desembolsado» (§12.2): el crédito (id) y la fecha opcional (vacía =
 * hoy en hora de Colombia, la pone la base). No puede ser futura; que no sea
 * anterior a la aprobación y que el crédito esté aprobado lo comprueba la base.
 */
export const esquemaMarcarDesembolso = z.object({
  id: z.uuid({ error: "Falta el id de la solicitud." }),
  fecha: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? v : undefined))
    .pipe(
      z
        .string()
        .refine(esFechaISO, { error: "Escribe una fecha válida." })
        .refine((v) => v <= hoyBogota(), { error: "La fecha de desembolso no puede ser futura." })
        .optional(),
    ),
});

/** Pesos enteros de un campo de texto («1.500.000»): null si no es un entero positivo. */
const esquemaPesos = (mensaje: string) =>
  z.string({ error: mensaje }).transform((v, ctx) => {
    const valor = leerMontoPesos(v);
    if (valor === null || valor <= 0) {
      ctx.addIssue({ code: "custom", message: mensaje });
      return z.NEVER;
    }
    return valor;
  });

/** Entero de un campo de texto, sin decimales (`Number("73.5")` no pasaría el regex). */
const esquemaEntero = (mensaje: string, minimo: number, maximo: number) =>
  z
    .string({ error: mensaje })
    .trim()
    .regex(/^[0-9]{1,3}$/, { error: mensaje })
    .transform(Number)
    .refine((v) => v >= minimo && v <= maximo, { error: mensaje });

/** Motivo de una acción del admin: 5 a 300 caracteres, espacios repetidos colapsados (igual que la base). */
const esquemaMotivoAdmin = z
  .string({ error: "Escribe el motivo." })
  .transform((v) => v.trim().replace(/\s+/g, " "))
  .pipe(
    z
      .string()
      .min(5, { error: "El motivo debe tener entre 5 y 300 caracteres." })
      .max(300, { error: "El motivo debe tener entre 5 y 300 caracteres." }),
  );

/**
 * Campos de las condiciones de un crédito, compartidos por «Editar condiciones» y
 * «Nuevo crédito» (mismo formulario: components/admin/EditarCondicionesCredito.tsx).
 * El cupo NO se exige aquí: el admin puede superarlo con su motivo.
 */
const camposCondiciones = {
  monto: esquemaPesos("Escribe en pesos, sin decimales, lo que recibe.").refine(
    (v) => v >= MONTO_MINIMO && v <= MONTO_MAXIMO_EDICION,
    { error: "Lo que recibe debe estar entre $ 100.000 y $ 1.000.000.000." },
  ),
  totalAPagar: esquemaPesos("Escribe en pesos, sin decimales, lo que devuelve.").refine((v) => v <= TOTAL_MAXIMO_EDICION, {
    error: "Lo que devuelve no puede pasar de $ 2.000.000.000.",
  }),
  plazoMeses: esquemaEntero(`El plazo debe ser un número entero de 1 a ${PLAZO_MAXIMO_MESES} meses.`, 1, PLAZO_MAXIMO_MESES),
  porcentaje: esquemaEntero("El porcentaje debe ser un número entero entre 50 y 100.", 50, 100),
  tipoCredito: z.enum(TIPOS_CREDITO, { error: "Elige el tipo de crédito." }),
  convenioId: z
    .string()
    .trim()
    .transform((v) => (v === "" ? null : v))
    .pipe(z.union([z.null(), z.uuid({ error: "Elige el convenio." })])),
  motivo: esquemaMotivoAdmin,
};

type DatosCondiciones = {
  monto: number;
  totalAPagar: number;
  tipoCredito: (typeof TIPOS_CREDITO)[number];
  convenioId: string | null;
};

/** Reglas entre campos: lo que devuelve ≥ lo que recibe y, si es convenio, cuál. */
function revisarCondiciones(datos: DatosCondiciones, ctx: z.RefinementCtx) {
  if (datos.totalAPagar < datos.monto) {
    ctx.addIssue({ code: "custom", path: ["totalAPagar"], message: "Lo que devuelve no puede ser menor que lo que recibe." });
  }
  if (datos.tipoCredito === "convenio" && !datos.convenioId) {
    ctx.addIssue({ code: "custom", path: ["convenioId"], message: "Elige el convenio." });
  }
}

/** Un crédito de cooperativa no lleva convenio aunque el formulario lo haya mandado. */
function limpiarConvenio<T extends DatosCondiciones>(datos: T): T {
  return { ...datos, convenioId: datos.tipoCredito === "convenio" ? datos.convenioId : null };
}

/** «Editar condiciones» de /admin/creditos (admin_editar_condiciones_credito). */
export const esquemaEditarCondicionesCredito = z
  .object({ id: z.uuid({ error: "Falta el id de la solicitud." }), ...camposCondiciones })
  .superRefine(revisarCondiciones)
  .transform(limpiarConvenio);
export type CampoEditarCondiciones = "monto" | "totalAPagar" | "plazoMeses" | "porcentaje" | "tipoCredito" | "convenioId" | "motivo";

export function leerFormularioCondiciones(formData: FormData) {
  return {
    id: textoDe(formData, "id"),
    monto: textoDe(formData, "monto"),
    totalAPagar: textoDe(formData, "totalAPagar"),
    plazoMeses: textoDe(formData, "plazoMeses"),
    porcentaje: textoDe(formData, "porcentaje"),
    tipoCredito: textoDe(formData, "tipoCredito"),
    convenioId: textoDe(formData, "convenioId"),
    motivo: textoDe(formData, "motivo"),
  };
}

/**
 * «Nuevo crédito» de /admin/creditos (admin_crear_credito): el admin le crea a un
 * asociado un crédito ya aprobado, con las mismas condiciones de «Editar condiciones».
 */
export const esquemaCrearCreditoAdmin = z
  .object({ asociadoId: z.uuid({ error: "Busca primero al asociado por su cédula." }), ...camposCondiciones })
  .superRefine(revisarCondiciones)
  .transform(limpiarConvenio);
export type CampoCrearCreditoAdmin = CampoEditarCondiciones | "asociadoId";

export function leerFormularioCrearCredito(formData: FormData) {
  // Lleva también `id` (vacío): z.object lo descarta.
  return { ...leerFormularioCondiciones(formData), asociadoId: textoDe(formData, "asociadoId") };
}

/** Búsqueda del asociado por cédula en «Nuevo crédito». */
export const esquemaBuscarCedula = z.object({ cedula: esquemaCedula });

/**
 * «Corregir cédula» (admin_cambiar_cedula). La cédula es con lo que la persona
 * ingresa: el formulario lo advierte y la base deja el historial con el motivo.
 */
export const esquemaCambiarCedula = z.object({
  asociadoId: z.uuid({ error: "Falta el asociado." }),
  cedula: esquemaCedula,
  // La base guarda el motivo en el historial, que no guarda cédulas: rechaza 6+ dígitos seguidos.
  motivo: esquemaMotivoAdmin.refine((v) => !/[0-9]{6,}/.test(v), { error: "El motivo no debe incluir números de cédula." }),
});
export type CampoCambiarCedula = keyof z.input<typeof esquemaCambiarCedula>;

// ---------------------------------------------------------------------------
// Baja / reactivación de asociados (§12.6)
// ---------------------------------------------------------------------------

export const CAMPOS_ESTADO_ASOCIADO = ["asociadoId", "motivo"] as const;
export type CampoEstadoAsociado = (typeof CAMPOS_ESTADO_ASOCIADO)[number];

/** «Dar de baja» / «Reactivar»: el motivo es obligatorio (5 a 300 caracteres, igual que la base). */
export const esquemaCambiarEstadoAsociado = z.object({
  asociadoId: z.uuid({ error: "Falta el asociado." }),
  activo: z.enum(["true", "false"], { error: "Elige una acción válida." }).transform((v) => v === "true"),
  motivo: z
    .string({ error: "Escribe el motivo." })
    .transform((v) => v.trim().replace(/\s+/g, " "))
    .pipe(
      z
        .string()
        .min(5, { error: "El motivo debe tener entre 5 y 300 caracteres." })
        .max(300, { error: "El motivo debe tener entre 5 y 300 caracteres." }),
    ),
});

// ---------------------------------------------------------------------------
// Editar datos del asociado (nombre, celular, correo institucional, nómina)
// ---------------------------------------------------------------------------

export type CampoEditarDatosAsociado =
  | "asociadoId"
  | "nombre"
  | "telefono"
  | "correoInstitucional"
  | "nomina_entidad"
  | "nomina_entidad_otra"
  | "nomina_tipo"
  | "nomina_numero";

/** Texto opcional de un correo: vacío → null; si viene, en minúsculas y con formato válido. */
const esquemaCorreoOpcional = z
  .string()
  .transform((v) => v.trim().toLowerCase())
  .pipe(z.union([z.literal(""), z.email({ error: "Revisa el correo: no es válido." }).max(254)]))
  .transform((v) => (v === "" ? null : v));

/** Nombre del asociado en «Editar datos» (y en la vista de tabla de créditos): solo letras y espacios. */
export const esquemaNombreAsociado = z
  .string({ error: "Escribe el nombre." })
  .transform((v) => v.trim().replace(/\s+/g, " "))
  .pipe(
    z
      .string()
      .min(2, { error: "El nombre debe tener al menos 2 caracteres." })
      .max(120, { error: "El nombre puede tener máximo 120 caracteres." })
      .regex(/^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ ]+$/, { error: "El nombre solo puede tener letras y espacios." }),
  );

/** Celular del asociado en «Editar datos»: vacío = sin celular (null); si viene, 10 dígitos que empiezan por 3. */
export const esquemaTelefonoAsociado = z
  .string()
  .transform((v) => (v.trim() === "" ? null : normalizarCelular(v)))
  .pipe(z.union([z.null(), z.string().regex(/^3[0-9]{9}$/, { error: MENSAJES.celularFormato })]));

/**
 * «Editar datos» de la ficha del asociado (solo admin). Cédula, grado,
 * institución y asesor NO se editan aquí (cambian el ingreso, el cupo o las
 * comisiones). El correo institucional debe ser del dominio de su institución
 * (mismos dominios que la afiliación). Nómina vacía (sin entidad) = sin cuenta.
 */
export function crearEsquemaEditarDatosAsociado(institucion: CodigoInstitucion | null) {
  return z
    .object({
      asociadoId: z.uuid({ error: "Falta el asociado." }),
      nombre: esquemaNombreAsociado,
      telefono: esquemaTelefonoAsociado,
      correoInstitucional: esquemaCorreoOpcional,
      nomina_entidad: z.string().trim(),
      nomina_entidad_otra: z.string().transform((v) => v.trim().replace(/\s+/g, " ")),
      nomina_tipo: z.string().trim(),
      nomina_numero: z.string().transform((v) => v.replace(/[\s.\-]/g, "")),
    })
    .superRefine((datos, z4) => {
      // RS-M2: sin institución no hay dominio que validar, así que no se acepta correo institucional.
      if (datos.correoInstitucional && !institucion) {
        z4.addIssue({
          code: "custom",
          path: ["correoInstitucional"],
          message: "El asociado no tiene institución registrada: no se puede guardar un correo institucional.",
        });
      }
      if (datos.correoInstitucional && institucion && !correoInstitucionalValido(datos.correoInstitucional, institucion)) {
        z4.addIssue({
          code: "custom",
          path: ["correoInstitucional"],
          message: MENSAJE_DOMINIO_INSTITUCIONAL[institucion].replace("Usa tu", "Usa el"),
        });
      }
      if (datos.nomina_entidad) reglasCuentaNomina(datos, z4);
    })
    .transform(({ nomina_entidad, nomina_entidad_otra, nomina_tipo, nomina_numero, ...resto }) => ({
      ...resto,
      nomina: nomina_entidad
        ? cuentaNominaResuelta({ nomina_entidad, nomina_entidad_otra, nomina_tipo, nomina_numero })
        : null,
    }));
}

export type DatosEditadosAsociado = z.output<ReturnType<typeof crearEsquemaEditarDatosAsociado>>;

// ---------------------------------------------------------------------------
// Vista de tabla de /admin/creditos: varios cambios con UN solo motivo
// ---------------------------------------------------------------------------

/** Máximo de celdas cambiadas que se guardan en un solo envío de la tabla. */
export const MAX_CAMBIOS_TABLA_CREDITOS = 50;

/**
 * «Guardar cambios» de la vista de tabla (solo admin). Los datos de la persona van
 * UNA vez por asociado (aunque tenga varios créditos en la tabla) y la decisión, una
 * vez por solicitud. Campo ausente = sin cambio; celular vacío = quitar el celular.
 * Mismas reglas que «Editar datos», «Corregir cédula» y «Rechazar»: el motivo (5 a
 * 300 caracteres) sirve para todos y es el motivo del rechazo que verá el asociado.
 */
export const esquemaGuardarCambiosTablaCreditos = z
  .object({
    motivo: esquemaMotivoAdmin,
    personas: z
      .array(
        z.object({
          asociadoId: z.uuid({ error: "Falta el asociado." }),
          nombre: esquemaNombreAsociado.optional(),
          telefono: esquemaTelefonoAsociado.optional(),
          cedula: esquemaCedula.optional(),
        }),
      )
      .max(MAX_CAMBIOS_TABLA_CREDITOS),
    estados: z
      .array(
        z.object({
          solicitudId: z.uuid({ error: "Falta la solicitud." }),
          decision: z.enum(["aprobado", "rechazado"], { error: "Elige aprobar o rechazar." }),
        }),
      )
      .max(MAX_CAMBIOS_TABLA_CREDITOS),
  })
  .superRefine((datos, ctx) => {
    const total = contarCambiosTabla(datos);
    if (total === 0) ctx.addIssue({ code: "custom", path: ["personas"], message: "No hay cambios para guardar." });
    if (total > MAX_CAMBIOS_TABLA_CREDITOS) {
      ctx.addIssue({
        code: "custom",
        path: ["personas"],
        message: `Puedes guardar máximo ${MAX_CAMBIOS_TABLA_CREDITOS} cambios a la vez.`,
      });
    }
    if (new Set(datos.personas.map((p) => p.asociadoId)).size !== datos.personas.length) {
      ctx.addIssue({ code: "custom", path: ["personas"], message: "Hay una persona repetida en los cambios." });
    }
    if (new Set(datos.estados.map((e) => e.solicitudId)).size !== datos.estados.length) {
      ctx.addIssue({ code: "custom", path: ["estados"], message: "Hay una solicitud repetida en los cambios." });
    }
    // Mismo freno de «Corregir cédula»: el historial de la cédula no guarda números de cédula.
    if (datos.personas.some((p) => p.cedula !== undefined) && /[0-9]{6,}/.test(datos.motivo)) {
      ctx.addIssue({ code: "custom", path: ["motivo"], message: "El motivo no debe incluir números de cédula." });
    }
  });
export type EntradaCambiosTablaCreditos = z.input<typeof esquemaGuardarCambiosTablaCreditos>;

/** Celdas cambiadas de un envío de la tabla (cada dato de persona y cada decisión cuenta uno). */
export function contarCambiosTabla(datos: {
  personas: { nombre?: unknown; telefono?: unknown; cedula?: unknown }[];
  estados: unknown[];
}): number {
  const dePersonas = datos.personas.reduce(
    (suma, p) => suma + [p.nombre, p.telefono, p.cedula].filter((v) => v !== undefined).length,
    0,
  );
  return dePersonas + datos.estados.length;
}

// ---------------------------------------------------------------------------
// Equipo: cambiar el rol de un secretario / asesor
// ---------------------------------------------------------------------------

export const CAMPOS_CAMBIAR_ROL_EQUIPO = ["perfilId", "rol", "motivo"] as const;
export type CampoCambiarRolEquipo = (typeof CAMPOS_CAMBIAR_ROL_EQUIPO)[number];

/** Roles a los que se puede pasar a alguien del equipo (la base valida además cuál cambio es posible). */
export const ROLES_DESTINO_EQUIPO = ["asesor", "admin", "secretario"] as const;

/** «Cambiar rol» de /admin/asesores: motivo obligatorio (5 a 300 caracteres, igual que la base). */
export const esquemaCambiarRolEquipo = z.object({
  perfilId: z.uuid({ error: "Falta la persona." }),
  rol: z.enum(ROLES_DESTINO_EQUIPO, { error: "Elige el nuevo rol." }),
  motivo: esquemaCambiarEstadoAsociado.shape.motivo,
});

// ---------------------------------------------------------------------------
// Habilitar crédito tras un rechazo (§13.2)
// ---------------------------------------------------------------------------

export const CAMPOS_HABILITAR_CREDITO = ["asociadoId", "motivo"] as const;
export type CampoHabilitarCredito = (typeof CAMPOS_HABILITAR_CREDITO)[number];

/** «Habilitar crédito»: motivo obligatorio (5 a 300 caracteres, igual que la base). */
export const esquemaHabilitarCredito = z.object({
  asociadoId: z.uuid({ error: "Falta el asociado." }),
  motivo: esquemaCambiarEstadoAsociado.shape.motivo,
});

// ---------------------------------------------------------------------------
// Sorteo mensual (§12.10)
// ---------------------------------------------------------------------------

/** Mes del sorteo: «AAAA-MM» (input type=month) o «AAAA-MM-01»; sale siempre «AAAA-MM-01». */
export const esquemaRealizarSorteo = z.object({
  mes: z
    .string({ error: "Elige el mes del sorteo." })
    .trim()
    .regex(/^\d{4}-(0[1-9]|1[0-2])(-01)?$/, { error: "Elige el mes del sorteo." })
    .transform((v) => v.slice(0, 7) + "-01"),
});

// ---------------------------------------------------------------------------
// Asesores
// ---------------------------------------------------------------------------

const esquemaNombrePropio = (mensajeVacio: string) =>
  z
    .string({ error: mensajeVacio })
    .transform((v) => v.trim().replace(/\s+/g, " "))
    .pipe(
      z
        .string()
        .min(1, { error: mensajeVacio })
        .min(2, { error: "Debe tener al menos 2 caracteres." })
        .max(60, { error: "Puede tener máximo 60 caracteres." })
        .regex(/^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ ]+$/, { error: "Solo letras y espacios." }),
    );

/** Roles que el admin puede crear desde /admin/asesores (el equipo: asesores y secretarios). */
export const ROLES_EQUIPO = ["asesor", "secretario"] as const;

/** «Registrar asesor» / «Registrar secretario» de /admin/asesores. */
export const esquemaCrearAsesor = z.object({
  cedula: esquemaCedula,
  nombres: esquemaNombrePropio("Escribe los nombres."),
  apellidos: esquemaNombrePropio("Escribe los apellidos."),
  correo: esquemaCorreo,
  rol: z.enum(ROLES_EQUIPO, { error: "Elige un rol válido." }).default("asesor"),
});
export type CampoCrearAsesor = keyof z.input<typeof esquemaCrearAsesor>;

export function leerFormularioAsesor(formData: FormData) {
  return {
    cedula: textoDe(formData, "cedula"),
    nombres: textoDe(formData, "nombres"),
    apellidos: textoDe(formData, "apellidos"),
    correo: textoDe(formData, "correo"),
    rol: textoDe(formData, "rol") || "asesor",
  };
}

// ---------------------------------------------------------------------------
// Requerimientos de Ricardo (spec-requerimientos-ricardo §6, pieza 3m)
// ---------------------------------------------------------------------------

/** Fecha opcional «AAAA-MM-DD» de un <input type="date">: vacío → null. */
const esquemaFechaOpcional = z
  .string()
  .trim()
  .transform((v) => (v === "" ? null : v))
  .pipe(z.union([z.null(), z.string().refine(esFechaISO, { error: "Escribe una fecha válida." })]));

/** Selector de estado del proceso + fecha de inicio del embargo (detalle del asociado). */
export const esquemaActualizarProceso = z
  .object({
    asociadoId: z.uuid({ error: "Falta el asociado." }),
    estado: z.enum(ESTADOS_PROCESO, { error: "Elige un paso del proceso." }),
    fechaInicioEmbargo: esquemaFechaOpcional,
  })
  .superRefine((datos, ctx) => {
    if (!datos.fechaInicioEmbargo) return;
    if (datos.estado !== "operando" && datos.estado !== "terminado") {
      ctx.addIssue({
        code: "custom",
        path: ["fechaInicioEmbargo"],
        message: "La fecha de inicio del embargo solo se registra desde el paso «Operando».",
      });
      return;
    }
    if (datos.fechaInicioEmbargo < "2020-01-01") {
      ctx.addIssue({ code: "custom", path: ["fechaInicioEmbargo"], message: "Revisa la fecha: es muy antigua." });
    }
    // La base rechaza más de un mes en el futuro (normalizar_proceso_ejecutivo).
    if (diasEntre(hoyBogota(), datos.fechaInicioEmbargo) > 31) {
      ctx.addIssue({
        code: "custom",
        path: ["fechaInicioEmbargo"],
        message: "La fecha de inicio del embargo no puede estar a más de un mes en el futuro.",
      });
    }
  });
export type CampoActualizarProceso = "asociadoId" | "estado" | "fechaInicioEmbargo";

/** «Marcar atendida» de la bandeja de alertas. */
export const esquemaMarcarAlerta = z.object({
  alertaId: z.uuid({ error: "Falta la alerta." }),
});

/** «Registrar pago de comisión» (pagos_comision; sin update ni delete: se corrige con «Ajuste»). */
export const esquemaPagoComision = z
  .object({
    asesorId: z.uuid({ error: "Elige el asesor." }),
    periodoCorte: z
      .string()
      .trim()
      .refine((v) => esFechaISO(v) && esDiaDeCorte(v), { error: "Elige el periodo (corte del día 15)." }),
    concepto: z.enum(CONCEPTOS_COMISION, { error: "Elige el concepto." }),
    monto: z
      .string()
      .transform((v, ctx) => {
        const valor = leerMontoPesos(v);
        if (valor === null) {
          ctx.addIssue({ code: "custom", message: "Escribe el monto en pesos, sin decimales." });
          return z.NEVER;
        }
        if (Math.abs(valor) > MONTO_MAXIMO_PAGO) {
          ctx.addIssue({ code: "custom", message: MENSAJE_MONTO_TOPE });
          return z.NEVER;
        }
        return valor;
      }),
    asociadoId: z
      .string()
      .trim()
      .transform((v) => (v === "" ? null : v))
      .pipe(z.union([z.null(), z.uuid({ error: "Elige un cliente válido." })])),
    nota: z
      .string()
      .transform((v) => v.trim().replace(/\s+/g, " "))
      .pipe(z.string().max(300, { error: "La nota puede tener máximo 300 caracteres." }))
      .transform((v) => (v === "" ? null : v)),
  })
  .superRefine((datos, ctx) => {
    // Mismas reglas que pagos_comision_monto_chk.
    if (datos.concepto === "ajuste" && datos.monto === 0) {
      ctx.addIssue({ code: "custom", path: ["monto"], message: "Un ajuste no puede ser de $0." });
    } else if (datos.concepto === "viaje_100_embargos" && datos.monto < 0) {
      ctx.addIssue({ code: "custom", path: ["monto"], message: "El monto no puede ser negativo." });
    } else if (datos.concepto !== "ajuste" && datos.concepto !== "viaje_100_embargos" && datos.monto <= 0) {
      ctx.addIssue({ code: "custom", path: ["monto"], message: "El monto debe ser mayor que cero (para descontar usa «Ajuste»)." });
    }
  });
export type CampoPagoComision = "asesorId" | "periodoCorte" | "concepto" | "monto" | "asociadoId" | "nota";

export function leerFormularioPagoComision(formData: FormData) {
  return {
    asesorId: textoDe(formData, "asesorId"),
    periodoCorte: textoDe(formData, "periodoCorte"),
    concepto: textoDe(formData, "concepto"),
    monto: textoDe(formData, "monto"),
    asociadoId: textoDe(formData, "asociadoId"),
    nota: textoDe(formData, "nota"),
  };
}

/** Interruptor «Atiende asociados» de /admin/asesores. */
export const esquemaAtiendeAsociados = z.object({
  perfilId: z.uuid({ error: "Falta la persona." }),
  atiende: z.enum(["true", "false"], { error: "Valor inválido." }).transform((v) => v === "true"),
});

/** Motivo obligatorio de una corrección o anulación de pago (5 a 300, igual que la base). */
const esquemaMotivoPago = z
  .string()
  .transform((v) => v.trim().replace(/\s+/g, " "))
  .pipe(
    z
      .string()
      .min(5, { error: "Escribe el motivo (mínimo 5 caracteres)." })
      .max(300, { error: "El motivo puede tener máximo 300 caracteres." }),
  );

/**
 * «Corregir pago» (admin_editar_pago_comision): monto, concepto y/o nota;
 * vacío = no cambiar. La nota se borra con la casilla `borrarNota`.
 */
export const esquemaEditarPagoComision = z
  .object({
    pagoId: z.uuid({ error: "Falta el pago." }),
    motivo: esquemaMotivoPago,
    monto: z.string().transform((v, ctx) => {
      if (v.trim() === "") return null;
      const valor = leerMontoPesos(v);
      if (valor === null) {
        ctx.addIssue({ code: "custom", message: "Escribe el monto en pesos, sin decimales." });
        return z.NEVER;
      }
      if (Math.abs(valor) > MONTO_MAXIMO_PAGO) {
        ctx.addIssue({ code: "custom", message: MENSAJE_MONTO_TOPE });
        return z.NEVER;
      }
      return valor;
    }),
    concepto: z
      .string()
      .trim()
      .transform((v) => (v === "" ? null : v))
      .pipe(z.union([z.null(), z.enum(CONCEPTOS_COMISION, { error: "Elige el concepto." })])),
    nota: z
      .string()
      .transform((v) => v.trim().replace(/\s+/g, " "))
      .pipe(z.string().max(300, { error: "La nota puede tener máximo 300 caracteres." })),
    borrarNota: z.boolean(),
  })
  .transform(({ nota, borrarNota, ...resto }) => ({
    ...resto,
    // null = no cambiar; "" = borrar la nota (así lo entiende la RPC).
    nota: borrarNota ? "" : nota === "" ? null : nota,
  }))
  .superRefine((datos, ctx) => {
    if (datos.monto === null && datos.concepto === null && datos.nota === null) {
      ctx.addIssue({ code: "custom", path: ["monto"], message: "No hay cambios para guardar." });
    }
  });
export type CampoEditarPagoComision = "pagoId" | "motivo" | "monto" | "concepto" | "nota";

export function leerFormularioEditarPago(formData: FormData) {
  return {
    pagoId: textoDe(formData, "pagoId"),
    motivo: textoDe(formData, "motivo"),
    monto: textoDe(formData, "monto"),
    concepto: textoDe(formData, "concepto"),
    nota: textoDe(formData, "nota"),
    borrarNota: formData.get("borrarNota") === "on",
  };
}

/** «Anular pago» (admin_anular_pago_comision): motivo obligatorio. */
export const esquemaAnularPagoComision = z.object({
  pagoId: z.uuid({ error: "Falta el pago." }),
  motivo: esquemaMotivoPago,
});

// ---------------------------------------------------------------------------
// Fotos de afiliación y PDF del proceso (pedido de Sebas, 8-nov)
// ---------------------------------------------------------------------------

const CAMPOS_FOTO_ADMIN = ["foto_cedula_frente", "foto_cedula_reverso", "foto_selfie"] as const;
const campoFotoAdmin = z.enum(CAMPOS_FOTO_ADMIN, { error: "Esa foto no existe." });

/** Paso 1 de «Cambiar foto»: tipo y tamaño (el bucket los vuelve a exigir). */
export const esquemaPrepararCambioFoto = z.object({
  asociadoId: z.uuid({ error: "Falta el asociado." }),
  campo: campoFotoAdmin,
  tipo: z.enum(["image/jpeg", "image/png", "image/webp"], { error: "La foto debe ser JPG, PNG o WEBP." }),
  tamano: z
    .number()
    .int()
    .min(1, { error: "El archivo está vacío." })
    .max(5 * 1024 * 1024, { error: "La foto pesa más de 5 MB." }),
});

/** Paso 2: la ruta subida y el motivo (queda en «Cambios»). */
export const esquemaGuardarCambioFoto = z.object({
  asociadoId: z.uuid({ error: "Falta el asociado." }),
  campo: campoFotoAdmin,
  ruta: z.string().min(1).max(200),
  motivo: esquemaMotivoAdmin,
});

/** Paso 1 de «Subir documento»: solo PDF de máximo 10 MB. */
export const esquemaPrepararDocumentoProceso = z.object({
  asociadoId: z.uuid({ error: "Falta el asociado." }),
  tamano: z
    .number()
    .int()
    .min(1, { error: "El archivo está vacío." })
    .max(10 * 1024 * 1024, { error: "El documento pesa más de 10 MB." }),
});

/** Nombre visible del documento (como la base: 3 a 120 caracteres, espacios normalizados). */
export const esquemaNombreDocumentoProceso = z
  .string({ error: "Escribe el nombre del documento." })
  .transform((v) => v.trim().replace(/\s+/g, " "))
  .pipe(
    z
      .string()
      .min(3, { error: "El nombre debe tener entre 3 y 120 caracteres." })
      .max(120, { error: "El nombre debe tener entre 3 y 120 caracteres." }),
  );

export const esquemaGuardarDocumentoProceso = z.object({
  asociadoId: z.uuid({ error: "Falta el asociado." }),
  ruta: z.string().min(1).max(200),
  nombre: esquemaNombreDocumentoProceso,
});

export const esquemaQuitarDocumentoProceso = z.object({
  documentoId: z.uuid({ error: "Falta el documento." }),
  motivo: esquemaMotivoAdmin,
});

// ---------------------------------------------------------------------------
// Editar y eliminar a alguien del equipo (pedido de Sebas, 2026-12-04)
// ---------------------------------------------------------------------------

/** «Editar» un asesor o secretario: nombre, celular, descripción y si aparece en «Quiénes somos». */
export const esquemaEditarAsesor = z.object({
  perfilId: z.uuid({ error: "Falta la persona." }),
  nombre: esquemaNombreAsociado,
  telefono: esquemaTelefonoAsociado,
  descripcion: z
    .string()
    .transform((v) => v.trim().replace(/[ \t]+/g, " "))
    .pipe(
      z
        .string()
        .max(MAX_DESCRIPCION_PUBLICA, { error: `La descripción puede tener máximo ${MAX_DESCRIPCION_PUBLICA} caracteres.` }),
    ),
  mostrar: z.enum(["true", "false"]).transform((v) => v === "true"),
  quitarFoto: z.enum(["true", "false"]).transform((v) => v === "true"),
});
export type CampoEditarAsesor = "perfilId" | "nombre" | "telefono" | "descripcion" | "mostrar" | "foto";

export function leerFormularioEditarAsesor(formData: FormData) {
  return {
    perfilId: textoDe(formData, "perfilId"),
    nombre: textoDe(formData, "nombre"),
    telefono: textoDe(formData, "telefono"),
    descripcion: textoDe(formData, "descripcion"),
    mostrar: formData.get("mostrar") === "on" || formData.get("mostrar") === "true" ? "true" : "false",
    quitarFoto: textoDe(formData, "quitarFoto") === "true" ? "true" : "false",
  };
}

/** «Mi perfil» (admin, secretario o asesor, lo suyo): nombre completo, celular, descripción y si quita la foto. */
export const esquemaMiPerfil = esquemaEditarAsesor.pick({ nombre: true, telefono: true, descripcion: true, quitarFoto: true });
export type CampoMiPerfil = "nombre" | "telefono" | "descripcion" | "foto";

export function leerFormularioMiPerfil(formData: FormData) {
  return {
    nombre: textoDe(formData, "nombre"),
    telefono: textoDe(formData, "telefono"),
    descripcion: textoDe(formData, "descripcion"),
    quitarFoto: textoDe(formData, "quitarFoto") === "true" ? "true" : "false",
  };
}

/** «Eliminar» un asesor o secretario: a quién pasan sus clientes (vacío = sin asesor) y motivo. */
export const esquemaEliminarAsesor = z.object({
  perfilId: z.uuid({ error: "Falta la persona." }),
  reasignarA: z
    .string()
    .trim()
    .transform((v) => (v === "" || v === "ninguno" ? null : v))
    .pipe(z.union([z.null(), z.uuid({ error: "Elige a quién pasar los clientes." })])),
  motivo: esquemaMotivoAdmin,
});
export type CampoEliminarAsesor = "perfilId" | "reasignarA" | "motivo";
