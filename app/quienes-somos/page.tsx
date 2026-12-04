import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import { Logo } from "@/components/ui/Logo";
import { PERSONAS_MESA_DIRECTIVA } from "@/components/pantallas/landing/quienesSomosData";
import { embajadoresQuienesSomos } from "@/lib/equipo/publico";

export const metadata: Metadata = {
  title: "¿Quiénes somos? · Cooperativa Green Alliance",
};

export default async function QuienesSomosPage() {
  // Se genera en cada visita: los Embajadores son los asesores que el admin
  // maneja en /admin/asesores (editar, ocultar, eliminar) y deben verse al instante.
  await connection();
  const embajadores = await embajadoresQuienesSomos();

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
          <h1 className="m-0 font-display text-30 font-semibold tracking-titular text-ga-navy lg:text-34">¿Quiénes somos?</h1>

          <section aria-labelledby="mesa-directiva" className="rounded-24 bg-white p-5 sm:p-6 lg:p-8">
            <h2 id="mesa-directiva" className="m-0 font-display text-28 font-semibold text-ga-navy">
              Mesa Directiva
            </h2>
            <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 lg:gap-5">
              {PERSONAS_MESA_DIRECTIVA.map((integrante) => (
                <article key={integrante.nombre} className="rounded-24 bg-ga-fondo-suave p-6 text-center lg:p-7">
                  <div className="mx-auto flex h-[132px] w-[132px] items-center justify-center overflow-hidden rounded-full bg-[#E6EBEF]">
                    <Image
                      src={integrante.foto}
                      alt={`Foto de perfil de ${integrante.nombre}`}
                      width={132}
                      height={132}
                      className="h-[132px] w-[132px] object-cover"
                    />
                  </div>
                  <h3 className="mb-0 mt-4 font-display text-24 font-semibold text-ga-navy">{integrante.nombre}</h3>
                  {integrante.descripcion ? (
                    <p className="mb-0 mt-3 text-16 leading-155 text-ga-texto-2 lg:text-17">{integrante.descripcion}</p>
                  ) : null}
                </article>
              ))}
            </div>
          </section>

          {embajadores.length > 0 ? (
            <section aria-labelledby="embajadores" className="rounded-24 bg-white p-5 sm:p-6 lg:p-8">
              <h2 id="embajadores" className="m-0 font-display text-28 font-semibold text-ga-navy">
                Embajadores
              </h2>
              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:gap-5">
                {embajadores.map((embajador) => (
                  <article key={embajador.id} className="rounded-24 bg-ga-fondo-suave p-6 text-center lg:p-7">
                    <div className="mx-auto flex h-[132px] w-[132px] items-center justify-center overflow-hidden rounded-full bg-[#E6EBEF]">
                      {/* eslint-disable-next-line @next/next/no-img-element -- foto del bucket público de Supabase (JPG/PNG) */}
                      <img
                        src={embajador.foto}
                        alt={`Foto de perfil de ${embajador.nombre}`}
                        width={132}
                        height={132}
                        loading="lazy"
                        className="h-[132px] w-[132px] object-cover"
                      />
                    </div>
                    <h3 className="mb-0 mt-4 font-display text-22 font-semibold text-ga-navy">{embajador.nombre}</h3>
                    {embajador.descripcion ? (
                      <p className="mb-0 mt-3 whitespace-pre-line text-15 leading-155 text-ga-texto-2 lg:text-16">
                        {embajador.descripcion}
                      </p>
                    ) : null}
                  </article>
                ))}
              </div>
            </section>
          ) : null}
        </div>
      </div>
    </main>
  );
}
