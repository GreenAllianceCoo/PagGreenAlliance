import Image from "next/image";
import { EQUIPO_DIRECTIVO, FOTO_EQUIPO } from "@/components/pantallas/landing/quienesSomosData";
import type { Embajador } from "@/lib/equipo/publico";
import { retraso } from "@/lib/revelar";

/**
 * «¿Quiénes somos?» dentro de la landing (pedido de Sebas, 10-dic): va debajo
 * de «Empresas en convenio» y encima de las sedes. Antes era la página
 * /quienes-somos, que ahora redirige a este ancla (#c-quienes-somos).
 *
 * Los Embajadores salen de la base (lib/equipo/publico.ts) y se manejan en
 * Admin → Asesores; el equipo directivo es fijo (quienesSomosData.ts).
 * Márgenes en vez de `gap` en flex: los Mac antiguos (Safari < 14.1) no lo entienden.
 */
export function SeccionQuienesSomos({ embajadores, contenedor }: { embajadores: Embajador[]; contenedor: string }) {
  return (
    <section id="c-quienes-somos" className={`${contenedor} flex scroll-mt-4 flex-col gap-5 pb-11 lg:gap-6 lg:pb-20 xl:gap-8 xl:pb-24`}>
      <div data-revelar className="mx-auto flex w-full max-w-[1180px] flex-col gap-5 lg:gap-7">
        <h2 className="m-0 font-display text-28 font-semibold tracking-titular text-ga-navy sm:text-34 lg:text-44 xl:text-56">
          ¿Quiénes somos?
        </h2>
        <Image
          src={FOTO_EQUIPO.src}
          alt="Ricardo Varon, Sebastian Sandoval y Breinner Prieto en la sede de la cooperativa"
          width={FOTO_EQUIPO.ancho}
          height={FOTO_EQUIPO.alto}
          sizes="(min-width: 1260px) 1180px, 100vw"
          className="block h-auto w-full rounded-24"
        />
      </div>

      <div className="mx-auto flex w-full max-w-[1180px] flex-col gap-5 lg:gap-7">
        <div aria-label="Equipo directivo" role="group" className="rounded-24 bg-ga-superficie p-5 sm:p-6 lg:p-8">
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
                <h3 className="mb-0 mt-4 font-display text-24 font-semibold text-ga-navy">{integrante.nombre}</h3>
                <p className="mb-0 mt-1 text-16 font-semibold tracking-wide text-ga-verde">{integrante.cargo}</p>
              </article>
            ))}
          </div>
        </div>

        {embajadores.length > 0 ? (
          // En escritorio el cuadro se ajusta al número de embajadores (self-center lo encoge
          // a su contenido) y las tarjetas quedan centradas, también en la última fila.
          <div aria-label="Embajadores de marca" role="group" className="max-w-full rounded-24 bg-ga-superficie p-5 sm:p-6 lg:self-center lg:p-8">
            <div className="-m-2 flex flex-wrap justify-center lg:-m-2.5">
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
                  <p className="mb-0 mt-1 text-16 font-semibold tracking-wide text-ga-verde">
                    <abbr title="Embajador de marca" className="no-underline">
                      EM
                    </abbr>
                  </p>
                  {embajador.descripcion ? (
                    <p className="mb-0 mt-3 whitespace-pre-line text-15 leading-155 text-ga-texto-2 lg:text-16">{embajador.descripcion}</p>
                  ) : null}
                </article>
              ))}
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}
