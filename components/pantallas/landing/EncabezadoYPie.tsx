import Link from "next/link";
import { MenuEncabezado } from "@/components/pantallas/landing/MenuEncabezado";
import { BotonTema } from "@/components/ui/BotonTema";
import { IconoWhatsapp } from "@/components/ui/Iconos";
import { Logo } from "@/components/ui/Logo";

/**
 * Encabezado y pie del sitio público (pieza 2a), compartidos por la landing y
 * otras páginas públicas. `desdePagina`: el menú lleva las anclas (#c-convenios…) a la
 * landing cuando se abre desde otra página.
 */

const CONTENEDOR = "mx-auto w-full max-w-[1600px] px-4 sm:px-6 lg:px-10 xl:px-14";

export function EncabezadoSitio({ desdePagina = false }: { desdePagina?: boolean }) {
  return (
    <header className={`${CONTENEDOR} pb-0 pt-4`}>
      <div className="flex h-15 items-center justify-between gap-3 rounded-full bg-ga-superficie pl-3 pr-2 lg:h-[68px] lg:pl-4 lg:pr-3 lg:shadow-pildora">
        <div className="flex min-w-0 items-center gap-2.5 lg:gap-3">
          <MenuEncabezado desdePagina={desdePagina} />
          <Link href="/" aria-label="Cooperativa Green Alliance, inicio" className="block h-11 w-logo min-w-0 shrink">
            <Logo tone="dark" />
          </Link>
        </div>
        {/* Dic-2026 (pedido de Sebas): Afíliate es el botón principal (verde, al
            final, donde cae la vista) e Ingresar pasa a secundario. El sol/luna
            cambia entre modo claro y oscuro. */}
        <nav aria-label="Principal" className="flex shrink-0 items-center gap-1.5 sm:gap-2.5 lg:gap-3">
          {/* En celular el sol/luna va en el menú ☰ (MenuEncabezado). */}
          <BotonTema className="hidden sm:inline-flex" />
          {/* Con sesión activa, proxy.ts redirige /ingresar → /cuenta. En
              celular es un enlace de texto para que quepa junto a Afíliate. */}
          <Link
            href="/ingresar"
            className="inline-flex h-10 items-center rounded-full px-1.5 text-14 font-semibold text-ga-navy no-underline hover:text-ga-verde active:scale-[.97] sm:h-11 sm:border-1.5 sm:border-ga-linea sm:px-4 sm:text-15 sm:hover:border-ga-verde lg:h-12 lg:px-5 lg:text-16"
          >
            Ingresar
          </Link>
          <Link
            href="/afiliacion"
            className="inline-flex h-10 items-center gap-1.5 rounded-full bg-ga-verde px-3.5 text-14 font-semibold text-white no-underline shadow-[0_8px_20px_-10px_rgba(30,102,82,0.8)] transition duration-250 ease-ga hover:bg-ga-verde-oscuro active:scale-[.97] sm:h-11 sm:px-5 sm:text-15 lg:h-12 lg:px-6 lg:text-16"
          >
            Afíliate
            <svg aria-hidden="true" focusable="false" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className="hidden sm:block">
              <path d="M5 12h14M13 6l6 6-6 6" />
            </svg>
          </Link>
        </nav>
      </div>
    </header>
  );
}

type PieSitioProps = { whatsapp: string; whatsappUrl?: string | null; correo: string; textoVigilancia: string };

export function PieSitio({ whatsapp, whatsappUrl, correo, textoVigilancia }: PieSitioProps) {
  return (
    <footer className="px-4 pb-6 pt-2 lg:px-10 lg:pb-8">
      <div className="mx-auto flex max-w-[1280px] flex-col items-center gap-3 rounded-24 bg-ga-superficie px-5 py-6 text-center text-14 leading-150 text-ga-texto-2 lg:flex-row lg:justify-between lg:rounded-full lg:px-8 lg:py-5 lg:text-left lg:text-15 lg:leading-normal">
        <Logo variant="apilado" className="w-[150px] lg:w-[130px]" />
        <span className="flex flex-col gap-2.5 lg:block">
          <span>
            {whatsappUrl ? (
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Escribir a la cooperativa por WhatsApp, ${whatsapp} (se abre en una pestaña nueva)`}
                className="enlace inline-flex items-center gap-1.5 align-middle font-semibold"
              >
                <IconoWhatsapp tamano={18} />
                WhatsApp {whatsapp}
              </a>
            ) : (
              <>WhatsApp {whatsapp}</>
            )}{" "}
            · {correo}
          </span>
          <span className="hidden lg:inline"> · </span>
          <Link href="/politica-de-datos" className="enlace font-semibold">
            Política de datos
          </Link>
          <span className="hidden lg:inline"> · </span>
          <Link href="/afiliacion/estado" className="enlace font-semibold">
            ¿Cómo va mi solicitud?
          </Link>
          <span className="hidden lg:inline"> · </span>
          <span className="inline-flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-ga-verde" aria-hidden />
            {textoVigilancia}
          </span>
        </span>
      </div>
    </footer>
  );
}
