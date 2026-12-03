import Image from "next/image";
import Link from "next/link";
import { LOREM_MESA_DIRECTIVA, NOMBRES_EMBAJADORES, PERSONAS_MESA_DIRECTIVA } from "@/components/pantallas/landing/quienesSomosData";

export default function QuienesSomosPage() {
  return (
    <main className="min-h-dvh bg-ga-fondo-suave px-4 py-8 sm:px-6 lg:px-10 lg:py-12">
      <div className="mx-auto flex w-full max-w-[1180px] flex-col gap-7 lg:gap-9">
        <header className="flex items-center justify-between gap-3 rounded-20 bg-white px-4 py-3 sm:px-5">
          <h1 className="m-0 font-display text-24 font-semibold tracking-titular text-ga-navy sm:text-30">¿Quiénes somos?</h1>
          <Link
            href="/"
            className="inline-flex h-11 items-center rounded-full bg-ga-verde px-5 text-15 font-semibold text-white no-underline transition-colors duration-200 ease-out hover:bg-ga-verde-oscuro motion-reduce:transition-none"
          >
            Volver al inicio
          </Link>
        </header>

        <section className="rounded-24 bg-white p-5 sm:p-6 lg:p-8">
          <h2 className="m-0 font-display text-28 font-semibold text-ga-navy">Mesa Directiva</h2>
          <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 lg:gap-5">
            {PERSONAS_MESA_DIRECTIVA.map((integrante) => (
              <article key={integrante.nombre} className="rounded-24 bg-ga-fondo-suave p-6 text-center lg:p-7">
                <div className="mx-auto flex h-[132px] w-[132px] items-center justify-center overflow-hidden rounded-full bg-[#E6EBEF]">
                  <Image
                    src={integrante.foto}
                    alt={`Foto de perfil de ${integrante.nombre}`}
                    width={132}
                    height={132}
                    className="h-full w-full object-cover"
                  />
                </div>
                <h3 className="mb-0 mt-4 font-display text-24 font-semibold text-ga-navy">{integrante.nombre}</h3>
                <div className="mx-auto mt-2 h-5 w-28" aria-hidden="true" />
                <p className="mb-0 mt-3 text-16 leading-155 text-ga-texto-2 lg:text-17">{LOREM_MESA_DIRECTIVA}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="rounded-24 bg-white p-5 sm:p-6 lg:p-8">
          <h2 className="m-0 font-display text-28 font-semibold text-ga-navy">Embajadores</h2>
          <p className="mb-0 mt-2 text-15 text-ga-texto-2">{NOMBRES_EMBAJADORES.length} asesores</p>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:gap-5">
            {NOMBRES_EMBAJADORES.map((nombre) => (
              <article key={nombre} className="rounded-24 bg-ga-fondo-suave p-6 text-center lg:p-7">
                <div className="mx-auto flex h-[132px] w-[132px] items-center justify-center overflow-hidden rounded-full bg-[#E6EBEF]">
                  <Image
                    src="/avatars/avatar-default.png"
                    alt={`Foto de perfil de ${nombre}`}
                    width={132}
                    height={132}
                    className="h-full w-full object-cover"
                  />
                </div>
                <h3 className="mb-0 mt-4 font-display text-22 font-semibold text-ga-navy">{nombre}</h3>
              </article>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
