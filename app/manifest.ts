import type { MetadataRoute } from "next";

/**
 * Manifiesto de la app del asociado: instala toda la cuenta (/cuenta) con el
 * escudo de Green Alliance y la abre a pantalla completa. El service worker
 * (public/sw.js) deja ver sin internet el carné y lo último que se consultó.
 *
 * `id` se queda en "/cuenta/carne" a propósito: es la identidad con la que se
 * instaló el carné (PR 57). Si cambiara, los teléfonos que ya lo instalaron
 * quedarían con una app aparte; así Android la actualiza a la app completa.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Green Alliance",
    short_name: "Green Alliance",
    description: "Tu cuenta de asociado de la Cooperativa Green Alliance: carné, créditos y beneficios, también sin internet.",
    id: "/cuenta/carne",
    start_url: "/cuenta",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    lang: "es-CO",
    background_color: "#ffffff",
    theme_color: "#1e6652",
    // Íconos con fondo blanco, iguales al de iPhone (apple-touch-icon). El
    // «maskable» deja el escudo dentro de la zona segura para que Android lo
    // pueda recortar en círculo o gota sin cortarlo. Si se vuelven a cambiar,
    // usar un nombre de archivo nuevo: Chrome solo actualiza el ícono de las
    // apps ya instaladas cuando cambia la dirección del archivo.
    icons: [
      { src: "/pwa/icono-blanco-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/pwa/icono-blanco-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/pwa/icono-blanco-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    // Accesos al dejar presionado el ícono (Android).
    shortcuts: [
      { name: "Mi carné", short_name: "Carné", url: "/cuenta/carne", icons: [{ src: "/pwa/icono-blanco-192.png", sizes: "192x192" }] },
      { name: "Solicitar crédito", short_name: "Solicitar", url: "/cuenta/solicitar", icons: [{ src: "/pwa/icono-blanco-192.png", sizes: "192x192" }] },
      { name: "Beneficios", short_name: "Beneficios", url: "/cuenta/beneficios", icons: [{ src: "/pwa/icono-blanco-192.png", sizes: "192x192" }] },
    ],
  };
}
