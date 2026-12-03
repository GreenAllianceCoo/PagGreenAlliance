export const PERSONAS_MESA_DIRECTIVA = [
  {
    nombre: "Ricardo Varon",
    foto: "/avatars/avatar-default.png",
    descripcion:
      "Lorem ipsum dolor sit amet, consectetur adipiscing elit. Integer convallis, justo at feugiat faucibus, orci ipsum finibus eros, non volutpat lorem arcu eu est.",
  },
  {
    nombre: "Breinner Prieto",
    foto: "/avatars/avatar-default.png",
    descripcion:
      "Lorem ipsum dolor sit amet, consectetur adipiscing elit. Curabitur laoreet, libero vitae pulvinar rhoncus, magna nisl volutpat nunc, a placerat augue urna id nibh.",
  },
  {
    nombre: "Sebastian Sandoval",
    foto: "/avatars/avatar-default.png",
    descripcion:
      "Lorem ipsum dolor sit amet, consectetur adipiscing elit. Morbi ultrices, nisl id egestas accumsan, arcu justo porta enim, ac posuere justo nibh vitae lectus.",
  },
] as const;

/**
 * Embajadores con rol asesor (sin administradores):
 * - Fuente principal: listado público de /afiliacion en producción (03-dic-2026).
 * - Exclusión de admin: «Ricardo» aparece en ese listado por `atiende_asociados`
 *   (migración 20260929100700_ricardo_atiende_asociados.sql), por eso no entra.
 */
export const NOMBRES_EMBAJADORES = ["Carolina Vera", "Miguel Rueda", "Nany Baron", "Rafael Gonzalez"] as const;
