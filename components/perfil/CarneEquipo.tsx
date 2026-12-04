import Image from "next/image";
import { enmascararCedula } from "@/lib/mascara";

type CarneEquipoProps = {
  nombre: string;
  /** «CEO», «Asesor», «Secretaría»… */
  cargo: string;
  /** Cédula sin enmascarar; el carné la enmascara. */
  cedula: string;
  fotoUrl: string;
};

/**
 * Carné del equipo (admins, secretaría y asesores) en «Mi perfil» (pedido de
 * Sebas, 4-dic-2026). Mismo estilo C+ que el carné del asociado
 * (components/ui/CarneVirtual.tsx): tarjeta verde oscuro con manchas, logo y
 * cédula enmascarada; aquí la foto va en círculo (igual que «Quiénes somos»
 * y el editor de foto). El fondo verde es de marca: no cambia en modo oscuro.
 */
export function CarneEquipo({ nombre, cargo, cedula, fotoUrl }: CarneEquipoProps) {
  return (
    <section
      aria-label="Carné del equipo"
      className="relative flex w-full max-w-[700px] flex-col gap-5 overflow-hidden rounded-28 bg-ga-verde-oscuro p-5.5 text-white lg:p-9"
    >
      <span
        aria-hidden="true"
        className="absolute -right-[50px] -top-14 h-[190px] w-[190px] bg-ga-verde"
        style={{ borderRadius: "58% 42% 55% 45% / 48% 58% 42% 52%" }}
      />
      <span
        aria-hidden="true"
        className="absolute -bottom-[60px] -left-10 h-[150px] w-[150px] bg-ga-verde-mancha"
        style={{ borderRadius: "44% 56% 62% 38% / 52% 40% 60% 48%" }}
      />
      <div className="relative flex items-start justify-between gap-3">
        <Image
          src="/logos/blanco/green-alliance-wordmark-blanco.svg"
          alt="Cooperativa Green Alliance"
          width={4118}
          height={669}
          className="h-[34px] w-auto max-w-[60%]"
        />
        <span className="shrink-0 whitespace-nowrap rounded-full bg-ga-menta px-2.5 py-1 text-13 font-semibold text-ga-navy-chip-oscuro">
          Equipo activo
        </span>
      </div>
      <div className="relative flex items-center gap-4">
        {/* Foto del bucket público o de /public: no pasa por next/image. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={fotoUrl}
          alt={`Foto de ${nombre}`}
          width={104}
          height={104}
          data-testid="foto-carne-equipo"
          className="h-[84px] w-[84px] shrink-0 rounded-full bg-ga-verde object-cover shadow-[0_0_0_3px_rgba(255,255,255,.85)] lg:h-[104px] lg:w-[104px]"
        />
        <div className="flex min-w-0 flex-col gap-1">
          <span className="text-13 font-semibold uppercase tracking-etiqueta text-ga-menta-suave">Equipo Green Alliance</span>
          <strong className="break-words font-display text-22 font-semibold lg:text-34">{nombre}</strong>
        </div>
      </div>
      <dl className="relative m-0 grid grid-cols-2 gap-x-4 gap-y-3 text-14">
        <div className="min-w-0">
          <dt className="text-12 text-ga-menta-suave">Cargo</dt>
          <dd className="m-0 break-words font-semibold">{cargo}</dd>
        </div>
        <div className="min-w-0">
          <dt className="text-12 text-ga-menta-suave">Cédula</dt>
          <dd className="m-0 font-semibold" style={{ fontVariantNumeric: "tabular-nums" }}>
            {cedula ? enmascararCedula(cedula) : "—"}
          </dd>
        </div>
      </dl>
      <span className="relative text-14 text-ga-menta-suave">Identifica a quien atiende en nombre de la cooperativa.</span>
    </section>
  );
}
