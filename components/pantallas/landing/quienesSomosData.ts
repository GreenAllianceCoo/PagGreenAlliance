/**
 * Equipo directivo de /quienes-somos (fijo; pedido de Sebas, 4-dic: sin el título
 * «Mesa Directiva», con foto y cargo). Fotos JPG en public/quienes-somos (los Mac
 * antiguos no abren WebP), recortadas en cuadrado de 528 px.
 */
export const EQUIPO_DIRECTIVO: readonly { nombre: string; cargo: string; foto: string }[] = [
  { nombre: "Ricardo Varon", cargo: "CEO", foto: "/quienes-somos/ricardo-varon.jpg" },
  { nombre: "Breinner Prieto", cargo: "COO", foto: "/quienes-somos/breinner-prieto.jpg" },
  { nombre: "Sebastian Sandoval", cargo: "CTO", foto: "/quienes-somos/sebastian-sandoval.jpg" },
];

/** Foto del equipo que abre la página. */
export const FOTO_EQUIPO = { src: "/quienes-somos/equipo.jpg", ancho: 1920, alto: 1080 };

/**
 * RESPALDO de «Embajadores». La lista real sale de la base (asesores activos y
 * visibles, los mismos que se editan en /admin/asesores): lib/equipo/publico.ts.
 * Esta lista fija solo se muestra si la base no responde o la migración
 * 20261204000000_editar_eliminar_asesores todavía no está aplicada.
 */
export const NOMBRES_EMBAJADORES = ["Carolina Vera", "Miguel Rueda", "Nany Baron", "Rafael Gonzalez"] as const;
