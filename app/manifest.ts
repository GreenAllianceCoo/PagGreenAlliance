import type { MetadataRoute } from "next";

/**
 * Manifiesto para instalar el carné como app (función 5 del plan aprobado).
 * Abre directo en el carné; el service worker (public/sw.js) lo deja ver sin internet.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Carné Green Alliance",
    short_name: "Green Alliance",
    description: "Tu carné de asociado de la Cooperativa Green Alliance, también sin internet.",
    id: "/cuenta/carne",
    start_url: "/cuenta/carne",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    lang: "es-CO",
    background_color: "#1e6652",
    theme_color: "#1e6652",
    icons: [
      { src: "/pwa/icono-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/pwa/icono-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/pwa/icono-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
