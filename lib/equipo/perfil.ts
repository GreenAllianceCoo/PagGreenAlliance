import "server-only";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { registrar } from "@/lib/servidor/registro";
import { cargoDirectivo, fotoDemoDeQuienesSomos, nombreParaMostrar, tieneFotoPropia } from "./fotoDemo";

export type RolEquipo = "admin" | "secretario" | "asesor";

/** Lo que muestra «Mi perfil» (carné + datos editables). La cédula llega completa: el carné la enmascara. */
export type PerfilEquipo = {
  /** Nombre completo para el carné (si a un directivo le falta el apellido en la base, el de Quiénes somos). */
  nombre: string;
  /** Foto que queda si la persona quita la suya (la de Quiénes somos o el avatar). */
  fotoPorDefecto: string;
  rol: RolEquipo;
  /** «CEO», «Asesor», «Secretaría»… */
  cargo: string;
  cedula: string;
  telefono: string | null;
  descripcion: string | null;
  fotoUrl: string;
  /** true = la foto la subió la persona; false = la de la página (Quiénes somos) o el avatar. */
  fotoPropia: boolean;
  /** Solo asesores: si aparece en «Embajadores» (lo decide el admin). */
  enQuienesSomos: boolean;
  /** Admin que también atiende asociados (entra a /asesor). */
  atiende: boolean;
};

const ETIQUETA_ROL: Record<RolEquipo, string> = {
  admin: "Administrador",
  secretario: "Secretaría",
  asesor: "Asesor",
};

/**
 * Sesión + datos para «Mi perfil» (/admin/perfil y /asesor/perfil). Solo el
 * equipo activo (admin, secretario, asesor); cualquier otro rol vuelve a /cuenta.
 * Lee SU propia fila con la sesión (RLS), nunca la de otra persona.
 */
export async function cargarMiPerfil() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/ingresar");

  const { data: base } = await supabase
    .from("perfiles")
    .select("nombre_completo, rol, cedula, telefono, activo, atiende_asociados")
    .eq("id", user.id)
    .single();
  const rol = base?.rol as string | undefined;
  if (!base || !base.activo || (rol !== "admin" && rol !== "secretario" && rol !== "asesor")) redirect("/cuenta");

  // Columnas de la migración 20261204000000 (editar/eliminar asesores): si faltan, el perfil se ve igual sin ellas.
  const { data: extra, error } = await supabase
    .from("perfiles")
    .select("descripcion_publica, foto_publica_path, mostrar_en_quienes_somos")
    .eq("id", user.id)
    .maybeSingle();
  if (error) registrar("error", { evento: "mi_perfil_columnas_equipo_fallo", codigo: error.code });
  const fila = (extra ?? {}) as {
    descripcion_publica?: string | null;
    foto_publica_path?: string | null;
    mostrar_en_quienes_somos?: boolean | null;
  };

  const nombreBase = (base.nombre_completo as string | null) ?? "";
  const esAdmin = rol === "admin";
  const perfil: PerfilEquipo = {
    nombre: nombreParaMostrar(nombreBase, esAdmin),
    fotoPorDefecto: fotoDemoDeQuienesSomos(nombreBase, null, undefined, esAdmin),
    rol: rol as RolEquipo,
    cargo: (esAdmin ? cargoDirectivo(nombreBase, true) : null) ?? ETIQUETA_ROL[rol as RolEquipo],
    cedula: (base.cedula as string | null) ?? "",
    telefono: (base.telefono as string | null) ?? null,
    descripcion: fila.descripcion_publica ?? null,
    fotoUrl: fotoDemoDeQuienesSomos(nombreBase, fila.foto_publica_path ?? null, undefined, esAdmin),
    fotoPropia: tieneFotoPropia(fila.foto_publica_path),
    enQuienesSomos: fila.mostrar_en_quienes_somos ?? true,
    atiende: Boolean(base.atiende_asociados),
  };
  return { supabase, userId: user.id, perfil };
}

/** Solo la foto (para el botón de perfil del encabezado del asesor). */
export async function fotoDePerfil(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  nombre: string,
  esAdmin = false,
): Promise<string> {
  const { data } = await supabase.from("perfiles").select("foto_publica_path").eq("id", userId).maybeSingle();
  return fotoDemoDeQuienesSomos(
    nombre,
    (data as { foto_publica_path?: string | null } | null)?.foto_publica_path ?? null,
    undefined,
    esAdmin,
  );
}
