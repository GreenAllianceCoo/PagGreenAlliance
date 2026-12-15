"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { esAdminPrincipal } from "@/lib/admin/principal";
import { exigirAdmin, exigirAdminOSecretario } from "@/lib/admin/servidor";
import { correoDeCedula } from "@/lib/ingreso/servidor";
import { enviarCreditoHabilitado } from "@/lib/correo/credito";
import { destinatariosAviso } from "@/lib/correo/destinatarios";
import { avisarCorreoInstitucional } from "@/lib/correo/institucional";
import { avisarCambioCorreoIngreso } from "@/lib/correo/recuperacion";
import { dentroDelLimite } from "@/lib/servidor/limite";
import { registrar } from "@/lib/servidor/registro";
import { crearClienteAdmin } from "@/lib/supabase/admin";
import { erroresPorCampo, textoDe } from "@/lib/validaciones/comunes";
import {
  crearEsquemaEditarDatosAsociado,
  esquemaActualizarProceso,
  esquemaCambiarEstadoAsociado,
  esquemaHabilitarCredito,
  type CampoHabilitarCredito,
  type CampoActualizarProceso,
  type CampoEditarDatosAsociado,
  type CampoEstadoAsociado,
} from "@/lib/validaciones/admin";
import { esInstitucion } from "@/lib/validaciones/instituciones";
import {
  esquemaCambiarCorreoAdmin,
  esquemaCambiarCorreoDirectoAdmin,
  type CampoCambiarCorreoAdmin,
  type CampoCambiarCorreoDirectoAdmin,
} from "@/lib/validaciones/recuperacion";

export type EstadoActualizarProceso = {
  errores?: Partial<Record<CampoActualizarProceso, string>>;
  error?: string;
  mensaje?: string;
};

/** Textos de admin_actualizar_proceso_ejecutivo() / normalizar_proceso_ejecutivo() listos para mostrar. */
const MENSAJES_DE_LA_BASE = [
  // RS-01: nadie cambia el proceso de sus propios clientes ni el suyo.
  "Otro administrador debe actualizar el proceso de tus clientes",
  "Otro administrador debe actualizar tu propio proceso",
  "La fecha de inicio del embargo solo se registra desde el paso «Operando»",
  "La fecha de inicio del embargo no puede estar a más de un mes en el futuro",
  "No existe ese asociado",
];

/**
 * Selector «Estado del proceso ejecutivo» + «Fecha de inicio del embargo»
 * del detalle del asociado (spec-requerimientos-ricardo §3.6–§3.7 y §6,
 * pieza 3m). Admin o secretario (decisión de Sebas, 2-oct); escribe SOLO por la RPC
 * admin_actualizar_proceso_ejecutivo (la tabla no tiene privilegios de
 * escritura para authenticated) y el historial lo deja un trigger con la
 * fecha y el admin. Fecha vacía = conservar la actual (o hoy, al pasar a
 * «Operando»).
 */
export async function actualizarProcesoEjecutivo(
  _previo: EstadoActualizarProceso,
  formData: FormData,
): Promise<EstadoActualizarProceso> {
  const { supabase } = await exigirAdminOSecretario();

  const resultado = esquemaActualizarProceso.safeParse({
    asociadoId: textoDe(formData, "asociadoId"),
    estado: textoDe(formData, "estado"),
    fechaInicioEmbargo: textoDe(formData, "fechaInicioEmbargo"),
  });
  if (!resultado.success) {
    return { errores: erroresPorCampo<CampoActualizarProceso>(resultado.error) };
  }
  const { asociadoId, estado, fechaInicioEmbargo } = resultado.data;

  const { error } = await supabase.rpc("admin_actualizar_proceso_ejecutivo", {
    p_asociado_id: asociadoId,
    p_estado: estado,
    p_fecha_inicio_embargo: fechaInicioEmbargo,
  });
  if (error) {
    const conocido = MENSAJES_DE_LA_BASE.find((m) => error.message?.includes(m));
    if (!conocido) {
      registrar("error", { evento: "admin_proceso_ejecutivo_fallo", codigo: error.code, mensaje: error.message });
    }
    return { error: conocido ? `${conocido}.` : "No pudimos guardar el cambio. Intenta de nuevo." };
  }

  revalidatePath("/admin/asociados");
  revalidatePath(`/admin/asociados/${asociadoId}`);
  return { mensaje: "Proceso actualizado." };
}

export type EstadoCambiarEstadoAsociado = {
  errores?: Partial<Record<CampoEstadoAsociado, string>>;
  error?: string;
  mensaje?: string;
};

/** Textos de admin_cambiar_estado_asociado() listos para mostrar. */
const MENSAJES_ESTADO_ASOCIADO = [
  "No puedes cambiar tu propio estado; debe hacerlo otro administrador",
  "El motivo debe tener entre 5 y 300 caracteres",
  "El asociado no existe",
  "El asociado ya está activo",
  "El asociado ya está dado de baja",
  "No se puede desactivar a un administrador desde la app; pídelo al equipo técnico", // H-07
];

/**
 * «Dar de baja» / «Reactivar» del detalle del asociado (spec §12.6). Solo el
 * admin, por la RPC `admin_cambiar_estado_asociado` (motivo obligatorio,
 * historial en `historial_estado_asociado`; un update directo de
 * `perfiles.activo` lo rechaza la base). La baja deja `activo = false`: el
 * servidor corta /cuenta en cada carga, así que la sesión queda inservible.
 * Campos del formulario: `asociadoId`, `activo` («false» = dar de baja,
 * «true» = reactivar) y `motivo`.
 */
export async function cambiarEstadoAsociado(
  _previo: EstadoCambiarEstadoAsociado,
  formData: FormData,
): Promise<EstadoCambiarEstadoAsociado> {
  const { supabase } = await exigirAdmin();

  const resultado = esquemaCambiarEstadoAsociado.safeParse({
    asociadoId: textoDe(formData, "asociadoId"),
    activo: textoDe(formData, "activo"),
    motivo: textoDe(formData, "motivo"),
  });
  if (!resultado.success) {
    return { errores: erroresPorCampo<CampoEstadoAsociado | "activo">(resultado.error) as EstadoCambiarEstadoAsociado["errores"] };
  }
  const { asociadoId, activo, motivo } = resultado.data;

  const { error } = await supabase.rpc("admin_cambiar_estado_asociado", {
    p_asociado_id: asociadoId,
    p_activo: activo,
    p_motivo: motivo,
  });
  if (error) {
    const conocido = MENSAJES_ESTADO_ASOCIADO.find((m) => error.message?.includes(m));
    if (!conocido) {
      registrar("error", { evento: "admin_estado_asociado_fallo", codigo: error.code, mensaje: error.message });
    }
    return { error: conocido ? `${conocido}.` : "No pudimos guardar el cambio. Intenta de nuevo." };
  }

  revalidatePath("/admin/asociados");
  revalidatePath(`/admin/asociados/${asociadoId}`);
  revalidatePath("/admin/asesores"); // también sirve para desactivar o reactivar a un secretario
  revalidatePath("/admin/historial");
  return { mensaje: activo ? "Asociado reactivado." : "Asociado dado de baja." };
}

export type EstadoHabilitarCredito = {
  errores?: Partial<Record<CampoHabilitarCredito, string>>;
  error?: string;
  mensaje?: string;
  /** Lo que aún impediría pedir (inactivo, sin_grado, sin_cupo, no_operando), ya traducido. */
  pendientes?: string[];
};

/** Textos de admin_habilitar_credito() listos para mostrar. */
const MENSAJES_HABILITAR = [
  "Solo un administrador puede habilitar el crédito de un asociado",
  "El motivo debe tener entre 5 y 300 caracteres",
  "No puedes habilitar tu propio crédito; debe hacerlo otro administrador",
  "El asociado no existe",
  "El asociado no tiene un crédito rechazado por habilitar",
  "Este rechazo ya fue habilitado",
];

const TEXTO_BLOQUEO: Record<string, string> = {
  inactivo: "la cuenta está dada de baja",
  sin_grado: "no tiene grado asignado",
  sin_cupo: "su grado no tiene cupo",
  no_operando: "su proceso ejecutivo aún no está en «Operando»",
};

/**
 * «Habilitar crédito» del detalle del asociado (spec §13.2). Solo el admin,
 * por la RPC `admin_habilitar_credito` (motivo 5–300, no sobre sí mismo, la
 * última solicitud debe estar rechazada y sin habilitar; deja una fila
 * inmutable en historial_solicitudes). El motivo NUNCA llega al asociado.
 * Después: correo al personal y aviso sin datos al institucional (no bloquean).
 * Campos: `asociadoId` y `motivo`.
 */
export async function habilitarCredito(
  _previo: EstadoHabilitarCredito,
  formData: FormData,
): Promise<EstadoHabilitarCredito> {
  const { supabase } = await exigirAdmin();

  const resultado = esquemaHabilitarCredito.safeParse({
    asociadoId: textoDe(formData, "asociadoId"),
    motivo: textoDe(formData, "motivo"),
  });
  if (!resultado.success) {
    return { errores: erroresPorCampo<CampoHabilitarCredito>(resultado.error) };
  }
  const { asociadoId, motivo } = resultado.data;

  const { data, error } = await supabase.rpc("admin_habilitar_credito", {
    p_asociado_id: asociadoId,
    p_motivo: motivo,
  });
  if (error) {
    const conocido = MENSAJES_HABILITAR.find((m) => error.message?.includes(m));
    if (!conocido) {
      registrar("error", { evento: "admin_habilitar_credito_fallo", codigo: error.code, mensaje: error.message });
    }
    return { error: conocido ? `${conocido}.` : "No pudimos guardar el cambio. Intenta de nuevo." };
  }
  const fila = Array.isArray(data) ? data[0] : data;
  const bloqueos = Array.isArray(fila?.bloqueos) ? (fila.bloqueos as string[]) : [];
  const pendientes = bloqueos.map((b) => TEXTO_BLOQUEO[b]).filter((t): t is string => Boolean(t));

  // Avisos: no bloquean. Nombre y cédula salen de la ficha (RLS del admin).
  const { data: perfil } = await supabase
    .from("perfiles")
    .select("nombre_completo, cedula, correo_institucional")
    .eq("id", asociadoId)
    .maybeSingle();
  if (perfil) {
    const correoPersonal = await correoDeCedula(perfil.cedula);
    const correo = destinatariosAviso(correoPersonal);
    await avisarCorreoInstitucional(correoPersonal, perfil.correo_institucional);
    if (correo.length > 0) await enviarCreditoHabilitado({ id: asociadoId, nombre: perfil.nombre_completo, correo });
  }

  revalidatePath("/admin/asociados");
  revalidatePath(`/admin/asociados/${asociadoId}`);
  revalidatePath("/cuenta");
  revalidatePath("/cuenta/solicitar");
  return {
    mensaje: pendientes.length
      ? `Crédito habilitado. Aún no podrá pedir porque ${pendientes.join(" y ")}.`
      : "Crédito habilitado. Ya puede hacer una nueva solicitud.",
    pendientes,
  };
}

// ---------------------------------------------------------------------------
// Recuperación de acceso: «Cambiar correo de ingreso»
// ---------------------------------------------------------------------------

export type EstadoCambiarCorreoIngreso = {
  errores?: Partial<Record<CampoCambiarCorreoAdmin | CampoCambiarCorreoDirectoAdmin | "confirmaCelular", string>>;
  error?: string;
  mensaje?: string;
};

/** Textos de admin_validar_cambio_correo() / admin_registrar_cambio_correo() listos para mostrar. */
const MENSAJES_CAMBIO_CORREO = [
  "Otro administrador debe cambiar el correo de tus clientes",
  "No puedes cambiar tu propio correo de ingreso desde aquí; usa tu perfil",
  "El motivo debe tener entre 5 y 300 caracteres",
  "El asociado no existe",
  "Otro administrador debe cambiar el correo: cambiaste el asesor de esta persona hace menos de 24 horas",
  "No hay una solicitud de recuperación pendiente de esta persona",
  "La solicitud elegida no es una solicitud pendiente de esta persona", // H-03
  "La solicitud debe tener al menos 10 minutos de creada", // H-03
  "El correo de ingreso actual no coincide con el de la solicitud elegida", // H-03
  "La solicitud ya fue resuelta", // H-03
  "El correo nuevo no es válido", // directo (15-dic)
  "El correo de ingreso actual no coincide con el correo nuevo", // directo (15-dic)
];

/**
 * «Cambiar correo de ingreso» (recuperación de acceso, H-03). Solo el admin, con
 * motivo obligatorio (5 a 300). Orden (SEC-REC-03: validar ANTES de tocar
 * Auth): valida → límite → RPC admin_validar_cambio_correo (asociado, solicitud elegida,
 * no es suyo ni su cliente, no le cambió el asesor en 24 h, solicitud pendiente de 10+ min) →
 * si el celular no coincidía exige la casilla → cambia el correo de AUTH con el
 * correo de LA SOLICITUD (no del admin, service role) → cierra TODAS las sesiones
 * (SEC-REC-04) → deja el historial con admin_registrar_cambio_correo → avisa al anterior
 * y al nuevo (después). Campos: asociadoId, solicitudId, motivo y confirmaCelular.
 *
 * Cambio DIRECTO (pedido de Sebas, 15-dic): si no llega solicitudId, el admin escribió
 * el correo nuevo (campo correoNuevo). Mismas reglas salvo la solicitud y su espera de
 * 10 minutos: admin_validar_cambio_correo_directo antes de Auth y
 * admin_registrar_cambio_correo_directo después (marca atendida/reemplazada las pendientes).
 */
export async function cambiarCorreoIngreso(
  _previo: EstadoCambiarCorreoIngreso,
  formData: FormData,
): Promise<EstadoCambiarCorreoIngreso> {
  const { supabase, userId } = await exigirAdmin();

  // Sin solicitud elegida: el admin escribió el correo nuevo (pedido de Sebas, 15-dic).
  const directo = textoDe(formData, "solicitudId") === "";
  let asociadoId: string;
  let motivo: string;
  let solicitudId: string | null = null;
  let correoEscrito = "";
  if (directo) {
    const r = esquemaCambiarCorreoDirectoAdmin.safeParse({
      asociadoId: textoDe(formData, "asociadoId"),
      correoNuevo: textoDe(formData, "correoNuevo"),
      motivo: textoDe(formData, "motivo"),
    });
    if (!r.success) {
      return { errores: erroresPorCampo<CampoCambiarCorreoDirectoAdmin>(r.error) };
    }
    ({ asociadoId, motivo, correoNuevo: correoEscrito } = r.data);
  } else {
    const r = esquemaCambiarCorreoAdmin.safeParse({
      asociadoId: textoDe(formData, "asociadoId"),
      solicitudId: textoDe(formData, "solicitudId"),
      motivo: textoDe(formData, "motivo"),
    });
    if (!r.success) {
      return { errores: erroresPorCampo<CampoCambiarCorreoAdmin>(r.error) };
    }
    ({ asociadoId, motivo, solicitudId } = r.data);
  }
  const confirmaCelular = textoDe(formData, "confirmaCelular") === "on";

  if (asociadoId === userId) {
    return { error: "No puedes cambiar tu propio correo de ingreso desde aquí; usa tu perfil." };
  }
  if (!(await dentroDelLimite("admin-cambio-correo", userId, 10, 60 * 60))) {
    return { error: "Hiciste muchos cambios seguidos. Intenta de nuevo en una hora." };
  }

  const traducirError = (error: { code?: string; message?: string } | null, evento: string): string => {
    const conocido = MENSAJES_CAMBIO_CORREO.find((m) => error?.message?.includes(m));
    if (!conocido) registrar("error", { evento, codigo: error?.code });
    return conocido ? `${conocido}.` : "No pudimos guardar el cambio. Intenta de nuevo.";
  };

  // 1) Validar ANTES de tocar Auth (con la sesión del admin: el actor es quien llama).
  let correoNuevo: string;
  if (directo) {
    // admin_validar_cambio_correo_directo devuelve el correo normalizado.
    const { data, error } = await supabase.rpc("admin_validar_cambio_correo_directo", {
      p_asociado_id: asociadoId,
      p_correo_nuevo: correoEscrito,
      p_motivo: motivo,
    });
    if (error || typeof data !== "string" || data === "") {
      return { error: traducirError(error, "admin_cambio_correo_directo_validar_fallo") };
    }
    correoNuevo = data;
  } else {
    // admin_validar_cambio_correo devuelve (o_solicitud_id, o_correo_nuevo, o_celular_coincide)
    const { data: resultadoValidar, error: errorValidar } = await supabase.rpc("admin_validar_cambio_correo", {
      p_asociado_id: asociadoId,
      p_solicitud_id: solicitudId,
      p_motivo: motivo,
    });
    if (errorValidar || !resultadoValidar || resultadoValidar.length === 0) {
      return { error: traducirError(errorValidar, "admin_cambio_correo_validar_fallo") };
    }

    const { o_correo_nuevo, o_celular_coincide: celularCoincide } = resultadoValidar[0] as {
      o_solicitud_id: string;
      o_correo_nuevo: string;
      o_celular_coincide: boolean;
    };
    correoNuevo = o_correo_nuevo;

    // 2) SEC-REC-01: si el celular no coincide, confirmación aparte.
    if (!celularCoincide && !confirmaCelular) {
      return {
        errores: {
          confirmaCelular: "Confirma que verificaste la identidad por el celular del perfil, no por el escrito en la solicitud.",
        },
      };
    }
  }

  const { data: perfil } = await supabase
    .from("perfiles")
    .select("nombre_completo")
    .eq("id", asociadoId)
    .maybeSingle();
  const nombre = (perfil?.nombre_completo as string | undefined) ?? "asociado";

  // 3) Cambio en Auth (service role, solo servidor). El correo viene de LA SOLICITUD
  //    o, en el cambio directo, del que escribió el admin (ya validado por la base).
  const admin = crearClienteAdmin();
  const { data: actual, error: errorLectura } = await admin.auth.admin.getUserById(asociadoId);
  if (errorLectura || !actual?.user) {
    registrar("error", { evento: "admin_cambio_correo_lectura_fallo", estado: errorLectura?.status });
    return { error: "No pudimos guardar el cambio. Intenta de nuevo." };
  }
  const anterior = actual.user.email ?? null;
  if (anterior && anterior.toLowerCase() === correoNuevo.toLowerCase()) {
    return { error: "Ese ya es su correo de ingreso." };
  }
  const { error: errorCambio } = await admin.auth.admin.updateUserById(asociadoId, {
    email: correoNuevo,
    email_confirm: true,
  });
  if (errorCambio) {
    if (errorCambio.code === "email_exists" || errorCambio.status === 422) {
      return { error: "Ese correo ya lo usa otra cuenta." };
    }
    registrar("error", { evento: "admin_cambio_correo_fallo", estado: errorCambio.status, codigo: errorCambio.code });
    return { error: "No pudimos guardar el cambio. Intenta de nuevo." };
  }

  // 4) SEC-REC-04: cerrar todas las sesiones abiertas de esa persona.
  const { error: errorSesiones } = await admin.rpc("cerrar_sesiones_usuario", { p_user_id: asociadoId });
  if (errorSesiones) {
    registrar("error", { evento: "admin_cambio_correo_cerrar_sesiones_fallo", codigo: errorSesiones.code });
  }

  // 5) Historial + solicitud atendida (con la sesión del admin).
  const { error: errorHistorial } = directo
    ? await supabase.rpc("admin_registrar_cambio_correo_directo", {
        p_asociado_id: asociadoId,
        p_correo_nuevo: correoNuevo,
        p_motivo: motivo,
      })
    : await supabase.rpc("admin_registrar_cambio_correo", {
        p_asociado_id: asociadoId,
        p_solicitud_id: solicitudId,
        p_motivo: motivo,
      });
  if (errorHistorial) {
    // El correo YA cambió: no se deshace; se deja el aviso en el registro del servidor.
    registrar("error", {
      evento: "admin_cambio_correo_historial_fallo",
      codigo: errorHistorial.code,
      mensaje: errorHistorial.message,
    });
    revalidatePath(`/admin/asociados/${asociadoId}`);
    return { error: "El correo cambió, pero no pudimos guardar el historial. Avisa al equipo técnico." };
  }

  after(() => avisarCambioCorreoIngreso({ nombre, anterior, nuevo: correoNuevo }));

  revalidatePath("/admin/asociados");
  revalidatePath(`/admin/asociados/${asociadoId}`);
  revalidatePath("/admin/alertas");
  return {
    mensaje: errorSesiones
      ? "Correo de ingreso cambiado, pero no pudimos cerrar sus sesiones abiertas. Avisa al equipo técnico."
      : "Correo de ingreso cambiado y sesiones anteriores cerradas. Avisamos al correo anterior y al nuevo.",
  };
}

export type EstadoEditarDatosAsociado = {
  errores?: Partial<Record<CampoEditarDatosAsociado, string>>;
  error?: string;
  mensaje?: string;
};

/** Textos de admin_editar_datos_asociado() listos para mostrar. */
const MENSAJES_EDITAR_DATOS = [
  "No puedes editar tus propios datos; debe hacerlo otro administrador",
  "No encontramos al asociado",
  "Es uno de tus clientes: otro administrador debe editar sus datos",
  "No hay cambios para guardar",
];
const MENSAJES_CORREO_INSTITUCIONAL = [
  "El asociado no tiene institución registrada: no se puede guardar un correo institucional",
  "El correo institucional no es del dominio de su institución",
];

/**
 * «Editar datos» de la ficha del asociado (pedido de Sebas, 14-oct): nombre,
 * celular, correo institucional y cuenta de nómina. Solo el admin y solo sobre
 * perfiles con rol asociado que no estén eliminados. Como el cambio de correo de
 * ingreso (RS-01), nadie edita sus propios datos ni los de sus clientes por aquí.
 * Cédula, grado, institución y asesor no se tocan (ingreso, cupo y comisiones).
 * Escribe SOLO por la RPC admin_editar_datos_asociado (migración 20261018100000),
 * que repite estas reglas y deja historial_cambio_datos_perfil; un UPDATE directo
 * de esas columnas sobre otra persona lo rechaza la base (RS-M3).
 */
export async function editarDatosAsociado(
  _previo: EstadoEditarDatosAsociado,
  formData: FormData,
): Promise<EstadoEditarDatosAsociado> {
  const { supabase, userId } = await exigirAdmin();

  const asociadoId = textoDe(formData, "asociadoId");
  if (asociadoId === userId) {
    return { error: "No puedes editar tus propios datos; debe hacerlo otro administrador." };
  }
  if (!(await dentroDelLimite("admin-editar-datos", userId, 30, 60 * 60))) {
    return { error: "Hiciste muchos cambios seguidos. Intenta de nuevo en una hora." };
  }

  const { data: perfil } = /^[0-9a-f-]{36}$/i.test(asociadoId)
    ? await supabase
        .from("perfiles")
        .select("rol, asesor_id, eliminado_at, institucion")
        .eq("id", asociadoId)
        .maybeSingle()
    : { data: null };
  if (!perfil || perfil.rol !== "asociado" || perfil.eliminado_at) {
    return { error: "No encontramos al asociado." };
  }
  if (perfil.asesor_id === userId && !(await esAdminPrincipal(supabase))) {
    return { error: "Es uno de tus clientes: otro administrador debe editar sus datos." };
  }

  const resultado = crearEsquemaEditarDatosAsociado(esInstitucion(perfil.institucion) ? perfil.institucion : null).safeParse({
    asociadoId,
    nombre: textoDe(formData, "nombre"),
    telefono: textoDe(formData, "telefono"),
    correoInstitucional: textoDe(formData, "correoInstitucional"),
    nomina_entidad: textoDe(formData, "nomina_entidad"),
    nomina_entidad_otra: textoDe(formData, "nomina_entidad_otra"),
    nomina_tipo: textoDe(formData, "nomina_tipo"),
    nomina_numero: textoDe(formData, "nomina_numero"),
  });
  if (!resultado.success) {
    return { errores: erroresPorCampo<CampoEditarDatosAsociado>(resultado.error) };
  }
  const datos = resultado.data;

  const { data: campos, error } = await supabase.rpc("admin_editar_datos_asociado", {
    p_asociado_id: asociadoId,
    p_nombre: datos.nombre,
    p_telefono: datos.telefono,
    p_correo_institucional: datos.correoInstitucional,
    p_nomina_entidad: datos.nomina?.entidad ?? null,
    p_nomina_tipo: datos.nomina?.tipo ?? null,
    p_nomina_numero: datos.nomina?.numero ?? null,
  });
  if (error) {
    const deCorreo = MENSAJES_CORREO_INSTITUCIONAL.find((m) => error.message?.includes(m));
    if (deCorreo) return { errores: { correoInstitucional: `${deCorreo}.` } };
    const conocido = MENSAJES_EDITAR_DATOS.find((m) => error.message?.includes(m));
    if (!conocido) registrar("error", { evento: "admin_editar_datos_fallo", codigo: error.code, mensaje: error.message });
    return { error: conocido ? `${conocido}.` : "No pudimos guardar los cambios. Intenta de nuevo." };
  }

  registrar("info", { evento: "admin_editar_datos_asociado", actor_id: userId, asociado_id: asociadoId, campos });

  revalidatePath("/admin/asociados");
  revalidatePath(`/admin/asociados/${asociadoId}`);
  // Migración 20261022000000: correo institucional o nómina → aviso personal al próximo ingreso.
  const avisado = Array.isArray(campos) && campos.some((c) => c === "correo_institucional" || c === "nomina");
  return {
    mensaje: avisado ? "Datos actualizados. El asociado verá un aviso la próxima vez que entre." : "Datos actualizados.",
  };
}
