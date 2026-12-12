"use server";

import {
  esEstadoSolicitudAfiliacion,
  normalizarCodigoSeguimiento,
  vistaSeguimiento,
  type VistaSeguimiento,
} from "@/lib/afiliacion/seguimiento";
import { dentroDelLimite, ipDelCliente } from "@/lib/servidor/limite";
import { registrar } from "@/lib/servidor/registro";
import { crearClienteAdmin } from "@/lib/supabase/admin";
import { esquemaCedula, normalizarCedula, textoDe } from "@/lib/validaciones/comunes";

export type EstadoConsultaSeguimiento = {
  errores?: { cedula?: string; codigo?: string };
  errorGeneral?: string;
  /** Lo que escribió (para no borrarlo si hay error). */
  valores?: { cedula: string; codigo: string };
  resultado?: VistaSeguimiento;
  /** Cambia en cada respuesta para mover el foco al resultado. */
  n?: number;
};

const NO_ENCONTRADA =
  "No encontramos una solicitud con esa cédula y ese código. Revisa los dos datos o escríbenos por WhatsApp.";

/**
 * P3 · «¿Cómo va mi solicitud?». Pide cédula Y código de seguimiento: con la
 * cédula sola no se dice nada (S-06). Límite: 10 consultas por hora por IP y
 * 10 por día por cédula. Responde solo el estado grueso y las fechas.
 */
export async function consultarSeguimiento(
  _previo: EstadoConsultaSeguimiento,
  formData: FormData,
): Promise<EstadoConsultaSeguimiento> {
  const cedulaTexto = textoDe(formData, "cedula").trim();
  const codigoTexto = textoDe(formData, "codigo").trim();
  const valores = { cedula: cedulaTexto, codigo: codigoTexto };
  const n = Date.now();

  const cedula = esquemaCedula.safeParse(normalizarCedula(cedulaTexto));
  const codigo = normalizarCodigoSeguimiento(codigoTexto);
  if (!cedula.success || !codigo) {
    return {
      errores: {
        cedula: cedula.success ? undefined : "Escribe tu número de cédula, solo números.",
        codigo: codigo ? undefined : "Escribe el código que te dimos al enviar, por ejemplo GA-7KQ2-M9XD.",
      },
      valores,
      n,
    };
  }

  const ip = await ipDelCliente();
  if (
    !(await dentroDelLimite("seguimiento-ip", ip, 10, 60 * 60)) ||
    !(await dentroDelLimite("seguimiento-cedula", cedula.data, 10, 24 * 60 * 60))
  ) {
    return { errorGeneral: "Hiciste varias consultas seguidas. Intenta de nuevo en una hora.", valores, n };
  }

  const { data, error } = await crearClienteAdmin()
    .from("solicitudes_afiliacion")
    .select("estado, created_at, fecha_revision")
    .eq("cedula", cedula.data)
    .eq("codigo_seguimiento", codigo)
    .maybeSingle();

  if (error) {
    registrar("error", { evento: "seguimiento_afiliacion_fallo", codigo: error.code, mensaje: error.message });
    return { errorGeneral: "No pudimos consultar en este momento. Intenta de nuevo en unos minutos.", valores, n };
  }
  if (!data || !esEstadoSolicitudAfiliacion(data.estado)) {
    return { errorGeneral: NO_ENCONTRADA, valores, n };
  }
  return {
    resultado: vistaSeguimiento(data.estado, data.created_at as string, (data.fecha_revision as string | null) ?? null),
    valores,
    n,
  };
}
