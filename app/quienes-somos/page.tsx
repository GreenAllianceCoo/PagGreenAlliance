import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import { Logo } from "@/components/ui/Logo";
import { EQUIPO_DIRECTIVO, FOTO_EQUIPO } from "@/components/pantallas/landing/quienesSomosData";
import { embajadoresQuienesSomos } from "@/lib/equipo/publico";
import { retraso } from "@/lib/revelar";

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
          <Image
            src={FOTO_EQUIPO.src}
            alt="Ricardo Varon, Sebastian Sandoval y Breinner Prieto en la sede de la cooperativa"
            width={FOTO_EQUIPO.ancho}
            height={FOTO_EQUIPO.alto}
            sizes="(min-width: 1260px) 1180px, 100vw"
            priority
            className="block h-auto w-full rounded-24 motion-safe:animate-ga-entrada"
          />

          <h1 className="m-0 font-display motion-safe:animate-ga-entrada [animation-delay:120ms] text-30 font-semibold tracking-titular text-ga-navy lg:text-34">¿Quiénes somos?</h1>

          <section aria-label="Equipo directivo" className="rounded-24 bg-white p-5 sm:p-6 lg:p-8">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3 lg:gap-5">
              {EQUIPO_DIRECTIVO.map((integrante, i) => (
                <article key={integrante.nombre} data-revelar style={retraso(i, 110)} className="rounded-24 bg-ga-fondo-suave p-6 text-center lg:p-7">
                  <div className="mx-auto h-[132px] w-[132px] overflow-hidden rounded-full bg-[#E6EBEF]">
                    <Image
                      src={integrante.foto}
                      alt={`Foto de ${integrante.nombre}`}
                      width={132}
                      height={132}
                      className="h-[132px] w-[132px] object-cover"
                    />
                  </div>
                  <h2 className="mb-0 mt-4 font-display text-24 font-semibold text-ga-navy">{integrante.nombre}</h2>
                  <p className="mb-0 mt-1 text-16 font-semibold tracking-wide text-ga-verde">{integrante.cargo}</p>
                </article>
              ))}
            </div>
          </section>

          {embajadores.length > 0 ? (
            // En escritorio el cuadro se ajusta al número de embajadores (self-center lo encoge
            // a su contenido) y las tarjetas quedan centradas, también en la última fila.
            // Márgenes en vez de `gap` en flex: los Mac antiguos (Safari < 14.1) no lo entienden.
            <section aria-labelledby="embajadores" className="max-w-full rounded-24 bg-white p-5 sm:p-6 lg:self-center lg:p-8">
              <h2 id="embajadores" className="m-0 text-center font-display text-28 font-semibold text-ga-navy lg:text-left">
                Embajadores
              </h2>
              <div className="-m-2 mt-2 flex flex-wrap justify-center lg:-m-2.5 lg:mt-1.5">
                {embajadores.map((embajador, i) => (
                  <article
                    key={embajador.id}
                    data-revelar
                    style={retraso(i % 4, 90)}
                    className="m-2 w-full rounded-24 bg-ga-fondo-suave p-6 text-center sm:w-[calc(50%-1rem)] lg:m-2.5 lg:w-[250px] lg:p-7"
                  >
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
