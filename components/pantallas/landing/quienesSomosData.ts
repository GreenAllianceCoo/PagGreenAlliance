/** Mesa Directiva (fija). `descripcion` vacía = la tarjeta muestra solo foto y nombre. */
export const PERSONAS_MESA_DIRECTIVA: readonly { nombre: string; foto: string; descripcion: string }[] = [
  {
    nombre: "Ricardo Varon",
    foto: "/avatars/avatar-default.png",
    descripcion: "",
  },
  {
    nombre: "Breinner Prieto",
    foto: "/avatars/avatar-default.png",
    descripcion: "",
  },
  {
    nombre: "Sebastian Sandoval",
    foto: "/avatars/avatar-default.png",
    descripcion: "",
  },
];

/**
 * RESPALDO de «Embajadores». La lista real sale de la base (asesores activos y
 * visibles, los mismos que se editan en /admin/asesores): lib/equipo/publico.ts.
 * Esta lista fija solo se muestra si la base no responde o la migración
 * 20261204000000_editar_eliminar_asesores todavía no está aplicada.
 */
export const NOMBRES_EMBAJADORES = ["Carolina Vera", "Miguel Rueda", "Nany Baron", "Rafael Gonzalez"] as const;
