import Link from "next/link";
import { MenuEncabezado } from "@/components/pantallas/landing/MenuEncabezado";
import { IconoWhatsapp } from "@/components/ui/Iconos";
import { Logo } from "@/components/ui/Logo";

/**
 * Encabezado y pie del sitio público (pieza 2a), compartidos por la landing y
 * /quienes-somos. `desdePagina`: el menú lleva las anclas (#c-convenios…) a la
 * landing cuando se abre desde otra página.
 */

const CONTENEDOR = "mx-auto w-full max-w-[1600px] px-4 sm:px-6 lg:px-10 xl:px-14";
const ENLACE_NAV_DESKTOP = "hidden text-16 font-semibold text-ga-navy no-underline hover:text-ga-verde lg:inline";

export function EncabezadoSitio({ desdePagina = false }: { desdePagina?: boolean }) {
  return (
    <header className={`${CONTENEDOR} pb-0 pt-4`}>
      <div className="flex h-15 items-center justify-between gap-3 rounded-full bg-white pl-3 pr-2 lg:h-[68px] lg:pl-4 lg:pr-3 lg:shadow-pildora">
        <div className="flex min-w-0 items-center gap-2.5 lg:gap-3">
          <MenuEncabezado desdePagina={desdePagina} />
          <Link href="/" aria-label="Cooperativa Green Alliance, inicio" className="block h-11 w-logo min-w-0 shrink">
            <Logo tone="dark" />
          </Link>
        </div>
        <nav aria-label="Principal" className="flex shrink-0 items-center gap-2 sm:gap-3">
          <Link href="/afiliacion" className={ENLACE_NAV_DESKTOP}>
            Afíliate
          </Link>
          {/* Con sesión activa, proxy.ts redirige /ingresar → /cuenta. */}
          <Link
            href="/ingresar"
            className="inline-flex h-11 items-center rounded-full bg-ga-verde px-4 text-15 font-semibold text-white no-underline transition duration-250 ease-ga hover:bg-ga-verde-oscuro active:scale-[.97] lg:h-12 lg:px-6 lg:text-16"
          >
            Ingresar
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
      <div className="mx-auto flex max-w-[1280px] flex-col items-center gap-3 rounded-24 bg-white px-5 py-6 text-center text-14 leading-150 text-ga-texto-2 lg:flex-row lg:justify-between lg:rounded-full lg:px-8 lg:py-5 lg:text-left lg:text-15 lg:leading-normal">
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
          <span className="inline-flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-ga-verde" aria-hidden />
            {textoVigilancia}
          </span>
        </span>
      </div>
    </footer>
  );
}
