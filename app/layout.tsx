import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Manrope } from "next/font/google";
import { BotonWhatsappFlotante } from "@/components/ui/BotonWhatsappFlotante";
import { RevelarAlDesplazar } from "@/components/ui/RevelarAlDesplazar";
import { SCRIPT_REVELAR } from "@/lib/revelar";
import { SCRIPT_TEMA } from "@/lib/tema";
import "./globals.css";

// Manrope (400/500/600; fase 2: sin 700/800) para todo el texto.
const manrope = Manrope({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-manrope",
  display: "swap",
});

// Rediseño C+ (25-sep-2026): Bricolage Grotesque (600) para títulos y
// cifras grandes (docs/Green Alliance C+.dc.html). Se usa con la clase
// utilitaria `font-display` (tailwind.config.ts); el resto del texto sigue
// en Manrope.
const bricolage = Bricolage_Grotesque({
  subsets: ["latin"],
  weight: ["600"],
  variable: "--font-bricolage",
  display: "swap",
});

// El texto del logo ya no usa Montserrat: se dibuja con las letras del SVG oficial
// (components/ui/Logo.tsx), así que no se descarga esa fuente.

export const metadata: Metadata = {
  title: "Cooperativa Green Alliance",
  description: "Plataforma de gestion de creditos para asociados",
  icons: {
    icon: "/logos/vector/favicon-32.png",
    apple: "/logos/vector/apple-touch-icon.png",
  },
  // Carné instalable en iPhone (Safari): nombre y barra de estado al abrirlo desde el inicio.
  appleWebApp: { capable: true, title: "Green Alliance", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0b161d" },
  ],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    // suppressHydrationWarning: los scripts de abajo agregan `data-tema`
    // (lib/tema.ts) y `data-ga-revelar` (lib/revelar.ts) a <html> antes de
    // que React hidrate.
    <html lang="es" data-scroll-behavior="smooth" className={`${manrope.variable} ${bricolage.variable}`} suppressHydrationWarning>
      <head>
        {/* Primero el tema, para que la página pinte ya en claro u oscuro. */}
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_TEMA }} />
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_REVELAR }} />
      </head>
      <body>
        {/* P10: primer Tab de la página → saltar el encabezado e ir al contenido (<main id="contenido">). */}
        <a
          href="#contenido"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-12 focus:bg-ga-verde focus:px-4 focus:py-3 focus:font-semibold focus:text-white"
        >
          Saltar al contenido
        </a>
        {children}
        <BotonWhatsappFlotante />
        {/*
          P1 (dic-2026): Vercel Web Analytics, sin cookies ni datos personales.
          Script oficial servido por Vercel desde el mismo dominio (no agrega
          dependencias). Solo cuenta si «Analytics» está prendido en el
          proyecto de Vercel; si no, la ruta no existe y no pasa nada.
        */}
        {process.env.NODE_ENV === "production" ? (
          <>
            <script dangerouslySetInnerHTML={{ __html: "window.va=window.va||function(){(window.vaq=window.vaq||[]).push(arguments)};" }} />
            <script defer src="/_vercel/insights/script.js" />
          </>
        ) : null}
        <RevelarAlDesplazar />
      </body>
    </html>
  );
}
