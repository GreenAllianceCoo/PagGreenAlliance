"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { crearClienteAdmin } from "@/lib/supabase/admin";
import { registrar } from "@/lib/servidor/registro";
import { erroresPorCampo } from "@/lib/validaciones/comunes";
import { esquemaMiPerfil, leerFormularioMiPerfil, type CampoMiPerfil } from "@/lib/validaciones/admin";
import {
  BUCKET_FOTOS_EQUIPO,
  PESO_MAXIMO_FOTO_EQUIPO,
  rutaFotoEquipoValida,
  rutaNuevaFotoEquipo,
  tipoRealDeImagen,
} from "./fotos";

export type EstadoMiPerfil = {
  errores?: Partial<Record<CampoMiPerfil, string>>;
  error?: string;
  mensaje?: string;
  /** Cambia en cada guardado exitoso: el formulario lo usa para limpiar la foto elegida. */
  guardadoEn?: number;
};

/** Textos de editar_mi_perfil() que se muestran tal cual. */
const MENSAJES_DE_LA_BASE = [
  "El nombre debe tener entre 2 y 120 caracteres",
  "El celular debe tener 10 dígitos y empezar por 3",
  "La descripción puede tener máximo 400 caracteres",
  "No hay cambios para guardar",
  "Solo el equipo de Green Alliance tiene perfil",
  "La foto no corresponde a tu perfil",
];

/**
 * «Guardar cambios» de Mi perfil. Cada quien edita SOLO lo suyo: la RPC
 * editar_mi_perfil() usa auth.uid() (no recibe a quién editar). La foto la
 * sube el servidor con service role a «<su id>/…» DESPUÉS de comprobar que la
 * sesión es de alguien del equipo activo; si la RPC falla, se borra.
 */
export async function editarMiPerfil(_previo: EstadoMiPerfil, formData: FormData): Promise<EstadoMiPerfil> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Tu sesión terminó. Vuelve a ingresar." };

  const { data: perfil } = await supabase.from("perfiles").select("rol, activo").eq("id", user.id).single();
  if (!perfil?.activo || !["admin", "secretario", "asesor"].includes(perfil.rol as string)) {
    return { error: "Solo el equipo de Green Alliance tiene perfil." };
  }

  const resultado = esquemaMiPerfil.safeParse(leerFormularioMiPerfil(formData));
  if (!resultado.success) return { errores: erroresPorCampo<CampoMiPerfil>(resultado.error) };
  const datos = resultado.data;

  const admin = crearClienteAdmin();
  let rutaFoto: string | null = datos.quitarFoto ? "" : null;
  const archivo = formData.get("foto");
  if (archivo instanceof File && archivo.size > 0) {
    if (archivo.size > PESO_MAXIMO_FOTO_EQUIPO) return { errores: { foto: "La foto puede pesar máximo 2 MB." } };
    const bytes = new Uint8Array(await archivo.arrayBuffer());
    const tipo = tipoRealDeImagen(bytes);
    if (!tipo) return { errores: { foto: "La foto debe ser JPG o PNG." } };
    const ruta = rutaNuevaFotoEquipo(user.id, tipo, `${Date.now().toString(36)}${crypto.randomUUID().slice(0, 6)}`);
    const { error: errorSubida } = await admin.storage
      .from(BUCKET_FOTOS_EQUIPO)
      .upload(ruta, bytes, { contentType: tipo, upsert: false, cacheControl: "31536000" });
    if (errorSubida) {
      registrar("error", { evento: "mi_perfil_foto_subida_fallo", mensaje: errorSubida.message });
      return { errores: { foto: "No pudimos subir la foto. Intenta de nuevo." } };
    }
    rutaFoto = ruta;
  }

  const { data, error } = await supabase.rpc("editar_mi_perfil", {
    p_nombre: datos.nombre,
    p_telefono: datos.telefono,
    p_descripcion: datos.descripcion,
    p_foto_path: rutaFoto,
  });
  if (error) {
    if (rutaFoto) await admin.storage.from(BUCKET_FOTOS_EQUIPO).remove([rutaFoto]);
    const conocido = MENSAJES_DE_LA_BASE.find((m) => error.message?.includes(m));
    if (conocido) return { error: `${conocido}.` };
    // PGRST202/42883: falta la función (o la versión con nombre, migración 20261205100000).
    if (error.code === "PGRST202" || error.code === "42883") {
      registrar("error", { evento: "mi_perfil_sin_migracion", codigo: error.code });
      return { error: "Falta aplicar la actualización de la base (perfil del equipo). Avisa al equipo técnico." };
    }
    registrar("error", { evento: "mi_perfil_fallo", codigo: error.code, mensaje: error.message });
    return { error: "No pudimos guardar los cambios. Intenta de nuevo." };
  }

  const fila = (Array.isArray(data) ? data[0] : data) as { foto_anterior?: string | null } | null;
  const anterior = fila?.foto_anterior;
  if (anterior && rutaFotoEquipoValida(anterior) && anterior.startsWith(`${user.id}/`)) {
    const { error: errorBorrado } = await admin.storage.from(BUCKET_FOTOS_EQUIPO).remove([anterior]);
    if (errorBorrado) registrar("error", { evento: "mi_perfil_foto_borrado_fallo", mensaje: errorBorrado.message });
  }

  revalidatePath("/admin/perfil");
  revalidatePath("/asesor/perfil");
  revalidatePath("/asesor");
  revalidatePath("/admin/demo");
  revalidatePath("/admin/asesores");
  revalidatePath("/"); // «¿Quiénes somos?» vive en la landing
  registrar("info", { evento: "mi_perfil_editado" });
  return { mensaje: "Cambios guardados.", guardadoEn: Date.now() };
}
