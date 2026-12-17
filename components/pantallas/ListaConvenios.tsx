"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { IconoWhatsapp } from "@/components/ui/Iconos";
import { ImagenCompatible } from "@/components/ui/ImagenCompatible";
import { Modal } from "@/components/ui/Modal";
import type { ResumenPublicacion } from "@/lib/beneficios/beneficios";
import type { Convenio } from "@/lib/convenios";
import { retraso } from "@/lib/revelar";

type ListaConveniosProps = {
  convenios: Convenio[];
  /** `landing`: tarjetas grandes (pieza 2a). `cuenta`: chips compactos de /cuenta (pieza 2b). */
  variante: "landing" | "cuenta";
  /** Publicaciones activas por id de convenio (solo /cuenta, para asociados; docs/spec-convenios.md §B5). */
  publicaciones?: Record<string, ResumenPublicacion[]>;
};

/** Viñeta verde de «Servicios» (pieza 3n). */
function Vineta() {
  return <span aria-hidden="true" className="mt-[0.55em] h-1.5 w-1.5 shrink-0 rounded-full bg-ga-verde" />;
}

/** Fase 2: sin logo van las iniciales de la empresa (antes un emoji). «Dr. Ribero Dental» → «DR». */
export function inicialesConvenio(nombre: string) {
  const palabras = nombre
    .replace(/\s+(s\.?\s?a\.?\s?s\.?|ltda\.?|s\.?a\.?)$/i, "")
    .split(/\s+/)
    .map((p) => p.replace(/[^\p{L}\p{N}]/gu, ""))
    .filter(Boolean);
  const letras = palabras.length > 1 ? palabras.slice(0, 2).map((p) => p[0]).join("") : (palabras[0] ?? "").slice(0, 2);
  return (letras || "GA").toUpperCase();
}

/**
 * Logo de marca (pieza 3w): cuadro blanco con filete y `object-contain`; sin logo, las
 * iniciales ocupan el mismo cuadro. Decorativo: el nombre de la empresa ya está al lado.
 */
function LogoMarca({ convenio, tamano }: { convenio: Convenio; tamano: 32 | 56 | 64 }) {
  const caja = { 32: "h-8 w-8", 56: "h-14 w-14", 64: "h-16 w-16" }[tamano];
  if (!convenio.logoUrl) {
    return (
      <span
        aria-hidden="true"
        className={`flex shrink-0 items-center justify-center rounded-12 bg-ga-verde-claro font-display font-semibold leading-none text-ga-verde ${caja} ${tamano === 32 ? "text-13" : "text-20"}`}
      >
        {inicialesConvenio(convenio.nombre)}
      </span>
    );
  }
  return (
    <span
      aria-hidden="true"
      className={`flex shrink-0 items-center justify-center overflow-hidden rounded-12 bg-white shadow-[inset_0_0_0_1px_var(--ga-linea)] ${caja}`}
    >
      {/* Logo del sitio (WebP con respaldo PNG) o subido desde /admin/convenios (bucket público).
          Medidas fijas, sin alturas en %: Safari viejo las calcula mal (ver LogoTarjeta). */}
      <ImagenCompatible src={convenio.logoUrl} claseMarco="block" className={`block object-contain p-1 ${caja}`} />
    </span>
  );
}

/**
 * Logo grande de la tarjeta de la landing: franja de ancho completo con el logo entero
 * (`object-contain`); sin logo, las iniciales sobre el fondo suave. Decorativo, como LogoMarca.
 */
function LogoTarjeta({ convenio }: { convenio: Convenio }) {
  return (
    <span
      aria-hidden="true"
      className={`flex h-28 w-full items-center justify-center overflow-hidden rounded-16 bg-ga-fondo-suave sm:h-32 xl:h-36 ${convenio.logoUrl ? "ga-fondo-logo" : ""}`}
    >
      {convenio.logoUrl ? (
        // Alto fijo igual al del cuadro, sin `h-full`: en Safari viejo (Mac antiguos) la
        // altura en % dentro de <picture> se calcula con el tamaño real del PNG y la
        // tarjeta se desborda sobre la sección de sedes.
        <ImagenCompatible
          src={convenio.logoUrl}
          loading="lazy"
          claseMarco="block w-full"
          className="block h-28 w-full object-contain p-3 sm:h-32 xl:h-36"
        />
      ) : (
        <span className="font-display text-44 font-semibold leading-none text-ga-verde">{inicialesConvenio(convenio.nombre)}</span>
      )}
    </span>
  );
}

/**
 * Portada (primer cuadro, .jpg) de los videos del propio sitio: «/convenios/x.mp4»
 * → «/convenios/x.jpg». Los enlaces externos se quedan sin portada.
 */
export function portadaDeVideo(src: string): string | undefined {
  return /^\/convenios\/[^/]+\.mp4$/i.test(src) ? src.replace(/\.mp4$/i, ".jpg") : undefined;
}

/**
 * Detalle de un convenio (pieza 3n): modal centrado en escritorio y hoja inferior en
 * celular, con descripción, servicios en viñetas, sedes (solo si tiene), NIT y
 * «Escribir por WhatsApp» (enlace wa.me directo, sin backend).
 */
function DetalleConvenio({
  convenio,
  publicaciones = [],
  onCerrar,
}: {
  convenio: Convenio;
  publicaciones?: ResumenPublicacion[];
  onCerrar: () => void;
}) {
  const idTitulo = useId();
  const medio = convenio.medio ?? undefined;
  return (
    <Modal abierto onCerrar={onCerrar} tituloId={idTitulo}>
      <div className="flex flex-col gap-3.5 lg:gap-4.5">
        <div className="flex items-center gap-3.5 pr-10">
          <LogoMarca convenio={convenio} tamano={64} />
          <div className="flex min-w-0 flex-col gap-0.5">
            <span className="text-12 font-semibold text-ga-verde lg:text-13">
              {convenio.especialidad}
            </span>
            <h2 id={idTitulo} className="m-0 font-display text-22 font-semibold text-ga-navy lg:text-30">
              {convenio.nombre}
            </h2>
          </div>
        </div>
        {medio?.tipo === "video" ? (
          // Sin autoplay; el arrastre de la hoja vive solo en el «grip», no captura los gestos del video.
          // Alto fijo (no aspect-ratio): Safari < 15 lo ignora y el video vertical, al reproducirse,
          // crecía más que la pantalla y dejaba los controles fuera de la vista.
          // Portada + preload="metadata": en Safari viejo, con preload="none" y sin portada
          // el recuadro quedaba vacío y sin controles visibles hasta pasar el mouse.
          <video
            controls
            playsInline
            preload="metadata"
            poster={portadaDeVideo(medio.src)}
            aria-label={`Video de ${convenio.nombre}`}
            className="block h-[220px] w-full rounded-22 bg-ga-navy object-contain sm:h-[315px]"
          >
            <source src={medio.src} type="video/mp4" />
          </video>
        ) : null}
        {medio?.tipo === "pdf" ? (
          <a
            href={medio.src}
            download
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-12.5 items-center justify-center gap-2 rounded-full bg-ga-verde px-5.5 py-2 text-center text-14 font-semibold text-white no-underline transition-colors duration-250 hover:bg-ga-verde-oscuro hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ga-verde lg:text-15"
          >
            Descargar presentación (PDF) · {medio.tamano}
          </a>
        ) : null}
        {convenio.descripcion ? (
          <p className="m-0 text-14 leading-150 text-ga-texto-2 lg:text-16 lg:leading-155">{convenio.descripcion}</p>
        ) : null}
        {convenio.servicios.length > 0 ? (
          <div className="flex flex-col gap-1.5 lg:gap-2">
            <h3 className="m-0 text-14 font-semibold text-ga-navy">Servicios</h3>
            <ul className="m-0 flex list-none flex-col gap-1.5 p-0 text-14 text-ga-texto-2 lg:gap-2 lg:text-16">
              {convenio.servicios.map((servicio) => (
                <li key={servicio} className="flex items-baseline gap-2.5">
                  <Vineta />
                  {servicio}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        {publicaciones.length > 0 ? (
          <div className="flex flex-col gap-1.5 lg:gap-2">
            <h3 className="m-0 text-14 font-semibold text-ga-navy">Promociones y catálogos</h3>
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
              {publicaciones.map((p) => (
                <li key={p.id}>
                  <Link
                    href={`/cuenta/beneficios/${p.id}`}
                    className="flex items-center justify-between gap-3 rounded-14 bg-ga-fondo-suave px-4 py-3 text-14 font-semibold text-ga-texto no-underline hover:bg-ga-verde-tint lg:text-15"
                  >
                    <span className="min-w-0">
                      <span className="block text-13 font-semibold text-ga-texto-3">
                        {p.tipo === "promocion" ? "Promoción" : "Catálogo"}
                        {p.beneficio ? ` · ${p.beneficio}` : ""}
                      </span>
                      <span className="block truncate">{p.titulo}</span>
                    </span>
                    <span aria-hidden="true" className="shrink-0 text-ga-verde">
                      Ver
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        {/* Sedes solo si el convenio tiene (Dr. Ribero y Racing Tours): si no, la fila no existe. */}
        {convenio.sedes.length > 0 ? (
          <div className="flex flex-col gap-1.5 lg:gap-2">
            <h3 className="m-0 text-14 font-semibold text-ga-navy">Sedes</h3>
            <div className="flex flex-col gap-1.5 text-14 text-ga-texto-2 lg:text-15">
              {convenio.sedes.map((sede) => (
                <span key={sede}>{sede}</span>
              ))}
            </div>
          </div>
        ) : null}
        <hr className="m-0 border-0 border-t border-ga-linea" />
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between lg:gap-5">
          <span className="text-13 text-ga-texto-3 lg:text-14">
            {convenio.nit ? `NIT ${convenio.nit}` : null}
            {convenio.whatsappTexto ? (
              <span className="sr-only"> · WhatsApp {convenio.whatsappTexto}</span>
            ) : null}
          </span>
          {convenio.whatsappUrl ? (
            <a
              href={convenio.whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex h-12.5 items-center justify-center gap-2.5 rounded-full border-1.5 border-ga-navy bg-ga-superficie px-5.5 text-14 font-semibold text-ga-navy no-underline transition-colors duration-250 hover:bg-ga-fondo-suave hover:text-ga-navy focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ga-verde lg:text-15"
            >
              <IconoWhatsapp tamano={18} />
              Escribir por WhatsApp
            </a>
          ) : null}
        </div>
      </div>
    </Modal>
  );
}

/** Lista de convenios con su detalle por marca (pieza 3n), en la landing y en /cuenta. */
export function ListaConvenios({ convenios, variante, publicaciones }: ListaConveniosProps) {
  const [abierto, setAbierto] = useState<Convenio | null>(null);
  const cerrar = () => setAbierto(null);

  return (
    <>
      <div
        className={
          variante === "landing"
            ? "grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 lg:gap-4 xl:grid-cols-4 xl:gap-5"
            : "flex flex-col gap-3 lg:grid lg:grid-cols-5"
        }
      >
        {convenios.map((convenio, indice) =>
          variante === "landing" ? (
            // Sin `h-full`: la grilla ya estira cada tarjeta al alto de su fila, y en Safari
            // viejo la altura en % hacía que la fila midiera menos que su contenido.
            // El envoltorio (`grid`) aparece al hacer scroll; el botón adentro se estira
            // solo (sin %), y así su transform de hover no choca con el de la entrada.
            <div key={convenio.nombre} data-revelar style={retraso(indice % 4, 80)} className="grid">
            <button
              type="button"
              aria-haspopup="dialog"
              onClick={() => setAbierto(convenio)}
              className="group flex flex-col gap-2.5 rounded-24 bg-ga-superficie p-4 text-left transition duration-300 ease-ga hover:-translate-y-1 hover:bg-ga-verde-tint hover:shadow-[0_14px_30px_-18px_rgba(20,33,43,0.35)] active:translate-y-0 motion-reduce:hover:translate-y-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ga-verde lg:rounded-28 lg:p-5 xl:gap-3 xl:p-6"
            >
              <LogoTarjeta convenio={convenio} />
              <span className="mt-1.5 text-13 font-semibold text-ga-verde xl:text-14">
                {convenio.especialidad}
              </span>
              <strong className="font-display text-20 font-semibold leading-115 text-ga-navy xl:text-24">
                {convenio.nombre}
              </strong>
              {/* Se omite si repite el nombre (evita leer dos veces lo mismo). */}
              {convenio.nombreCorto !== convenio.nombre ? (
                <span className="text-15 text-ga-texto-2 xl:text-16">{convenio.nombreCorto}</span>
              ) : null}
              <span className="mt-auto pt-1 text-14 font-semibold text-ga-verde underline xl:text-15">Ver detalle</span>
            </button>
            </div>
          ) : (
            <button
              key={convenio.nombre}
              type="button"
              aria-haspopup="dialog"
              onClick={() => setAbierto(convenio)}
              className="flex items-center gap-2.5 rounded-12 border border-ga-borde-tarjeta bg-ga-superficie p-3 text-left text-14 font-semibold text-ga-texto transition-colors duration-250 hover:bg-ga-fondo-suave focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ga-verde"
            >
              <LogoMarca convenio={convenio} tamano={32} />
              {convenio.nombreCorto}
            </button>
          ),
        )}
      </div>
      {abierto ? (
        <DetalleConvenio
          convenio={abierto}
          publicaciones={abierto.id ? publicaciones?.[abierto.id] : undefined}
          onCerrar={cerrar}
        />
      ) : null}
    </>
  );
}
