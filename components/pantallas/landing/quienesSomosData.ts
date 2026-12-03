export const PERSONAS_MESA_DIRECTIVA = [
  { nombre: "Ricardo Varon", foto: "/avatars/avatar-default.png" },
  { nombre: "Breinner Prieto", foto: "/avatars/avatar-default.png" },
  { nombre: "Sebastian Sandoval", foto: "/avatars/avatar-default.png" },
] as const;

/**
 * Embajadores con rol asesor (sin administradores):
 * - Fuente principal: listado público de /afiliacion en producción (03-dic-2026).
 * - Exclusión de admin: «Ricardo» aparece en ese listado por `atiende_asociados`
 *   (migración 20260929100700_ricardo_atiende_asociados.sql), por eso no entra.
 */
export const NOMBRES_EMBAJADORES = ["Carolina Vera", "Miguel Rueda", "Nany Baron", "Rafael Gonzalez"] as const;

export const LOREM_MESA_DIRECTIVA =
  "Lorem ipsum dolor sit amet, consectetur adipiscing elit. Vivamus posuere, sapien eu varius tempus, nunc erat volutpat eros, et tincidunt urna neque nec velit. Integer tincidunt, justo et volutpat iaculis, lorem mauris pretium arcu, sed fringilla urna sem a mi.";
