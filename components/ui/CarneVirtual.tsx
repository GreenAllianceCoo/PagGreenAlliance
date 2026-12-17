import Image from "next/image";
import Link from "next/link";
import { RelieveCarne } from "./RelieveCarne";
import styles from "./Carne.module.css";
import { enmascararCedula } from "@/lib/mascara";

export type CarneVirtualProps = {
  nombre: string;
  grado: string;
  institucion?: string;
  /** Cédula sin enmascarar; el componente la enmascara. */
  cedula: string;
  /** `undefined` = sin el dato: no se dibuja el chip de estado. */
  activo?: boolean;
  /** Destino de «Ver carné con QR» (el QR vive en su propia pantalla). `null` = sin enlace (ya estás ahí). */
  hrefQr?: string | null;
  /** Destino de «Ver empresas en convenio». */
  hrefConvenios?: string;
  /** URL firmada y corta de la foto del asociado (la arma el servidor). Sin ella no se dibuja foto. */
  fotoUrl?: string | null;
  /** El carné se asienta al abrir la vista del QR y queda quieto para la lectura. */
  verificacion?: boolean;
};

/**
 * Carné virtual del asociado (5.12 / P-109), estilo C+: tarjeta verde oscuro con
 * logo, «Afiliado Titular», nombre, grado, institución y cédula enmascarada.
 * Presentacional: solo recibe props. Nunca muestra la tasa.
 * Pieza 3u: en escritorio va en grilla 1.3fr/1fr con una columna lateral («Para usarlo en un
 * convenio»); en celular, el carné y debajo el enlace «Ver empresas en convenio».
 */
export function CarneVirtual({
  nombre,
  grado,
  institucion,
  cedula,
  activo,
  hrefQr = "/cuenta/carne",
  hrefConvenios = "#convenios",
  fotoUrl = null,
  verificacion = false,
}: CarneVirtualProps) {
  const tarjeta = (
    <section
      aria-label="Carné de asociado"
      className={`${styles.superficie} flex flex-col gap-4 rounded-28 p-5.5 lg:p-9`}
    >
      <div className="relative flex flex-wrap items-center justify-between gap-3">
        <Image
          src="/logos/blanco/green-alliance-wordmark-blanco.svg"
          alt="Cooperativa Green Alliance"
          width={4118}
          height={669}
          className="h-auto w-[48%] max-w-[210px]"
        />
        {activo !== undefined ? (
          <span className="whitespace-nowrap rounded-full bg-ga-menta px-2.5 py-1 text-13 font-semibold text-ga-navy-chip-oscuro">
            {activo ? "Asociado activo" : "Asociado inactivo"}
          </span>
        ) : null}
      </div>
      <div className="relative flex items-center gap-4">
        {fotoUrl ? (
          // URL firmada de Storage (caduca en minutos): no pasa por next/image.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={fotoUrl}
            alt={`Foto de ${nombre}`}
            width={96}
            height={96}
            data-testid="foto-carne"
            className="h-20 w-20 shrink-0 rounded-14 bg-ga-verde object-cover lg:h-24 lg:w-24"
          />
        ) : null}
        <div className="flex min-w-0 flex-col gap-1">
          {/* El carné imita un documento: aquí las mayúsculas sí van (fase 2). */}
          <span className="text-13 font-semibold uppercase tracking-etiqueta text-ga-menta-suave">Afiliado Titular</span>
          <strong className="break-words font-display text-22 font-semibold lg:text-34">{nombre}</strong>
        </div>
      </div>
      <dl className="relative m-0 grid grid-cols-2 gap-x-4 gap-y-3 text-14">
        <div className="min-w-0">
          <dt className="text-12 text-ga-menta-suave">Grado</dt>
          <dd className="m-0 break-words font-semibold">{grado}</dd>
        </div>
        <div className="min-w-0">
          <dt className="text-12 text-ga-menta-suave">Cédula</dt>
          <dd className="m-0 font-semibold" style={{ fontVariantNumeric: "tabular-nums" }}>
            {enmascararCedula(cedula)}
          </dd>
        </div>
        {institucion ? (
          <div className="col-span-2 min-w-0">
            <dt className="text-12 text-ga-menta-suave">Institución</dt>
            <dd className="m-0 break-words font-semibold">{institucion}</dd>
          </div>
        ) : null}
      </dl>
      <span className="relative text-14 text-ga-menta-suave">Muéstralo en cada empresa en convenio.</span>
    </section>
  );

  return (
    <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:gap-6">
      {verificacion ? (
        <div className={styles.verificacion}>{tarjeta}</div>
      ) : (
        <div data-revelar className={`${styles.entrada} w-full max-w-[700px]`}>
          <RelieveCarne>{tarjeta}</RelieveCarne>
        </div>
      )}
      <aside className="flex flex-col gap-3 lg:rounded-28 lg:bg-ga-superficie lg:p-[26px]">
        <h2 className="m-0 hidden font-display text-20 font-semibold text-ga-navy lg:block">Para usarlo en un convenio</h2>
        <p className="m-0 hidden text-15 leading-150 text-ga-texto-2 lg:block">
          Abre esta pantalla y muéstrasela a la empresa en convenio junto con tu documento. El carné no es un documento de identidad.
        </p>
        <Link
          href={hrefConvenios}
          className="flex h-12 items-center justify-center rounded-full border-1.5 border-ga-navy text-15 font-semibold text-ga-navy no-underline transition-colors duration-250 hover:bg-ga-fondo-suave focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ga-verde"
        >
          Ver empresas en convenio
        </Link>
        {hrefQr ? (
          <Link
            href={hrefQr}
            className="flex h-12 items-center justify-center rounded-full bg-ga-verde text-15 font-semibold text-white no-underline transition duration-250 motion-safe:active:scale-[.98] hover:bg-ga-verde-oscuro hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ga-verde"
          >
            Ver carné con QR
          </Link>
        ) : null}
      </aside>
    </div>
  );
}
