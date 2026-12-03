import Image from "next/image";
import Link from "next/link";
import { Logo } from "@/components/ui/Logo";
import { NOMBRES_EMBAJADORES, PERSONAS_MESA_DIRECTIVA } from "@/components/pantallas/landing/quienesSomosData";

export default function QuienesSomosPage() {
  return (
    <main className="min-h-dvh bg-ga-fondo-suave">
      <header className="mx-auto w-full max-w-[1600px] px-4 pb-0 pt-4 sm:px-6 lg:px-10 xl:px-14">
        <div className="flex h-15 items-center gap-3 rounded-full bg-white pl-3 pr-2 lg:h-[68px] lg:pl-4 lg:pr-3 lg:shadow-pildora">
          <Link href="/" aria-label="Cooperativa Green Alliance, inicio" className="block h-11 w-logo min-w-0 shrink">
            <Logo tone="dark" />
          </Link>
        </div>
      </header>

      <div className="px-4 py-8 sm:px-6 lg:px-10 lg:py-12">
        <div className="mx-auto flex w-full max-w-[1180px] flex-col gap-7 lg:gap-9">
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
                  <p className="mb-0 mt-3 text-16 leading-155 text-ga-texto-2 lg:text-17">{integrante.descripcion}</p>
                </article>
              ))}
            </div>
          </section>

          <section className="rounded-24 bg-white p-5 sm:p-6 lg:p-8">
            <h2 className="m-0 font-display text-28 font-semibold text-ga-navy">Embajadores</h2>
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
      </div>
    </main>
  );
}
