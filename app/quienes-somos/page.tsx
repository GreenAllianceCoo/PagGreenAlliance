import Image from "next/image";
import Link from "next/link";

const INTEGRANTES = [
  { nombre: "Ricardo Varon", foto: "/avatars/avatar-default.png" },
  { nombre: "Breinner Prieto", foto: "/avatars/avatar-default.png" },
  { nombre: "Sebastian Sandoval", foto: "/avatars/avatar-default.png" },
] as const;

export default function QuienesSomosPage() {
  return (
    <main className="min-h-dvh bg-ga-fondo-suave px-4 py-8 sm:px-6 lg:px-10 lg:py-12">
      <div className="mx-auto flex w-full max-w-[1100px] flex-col gap-8">
        <header className="flex flex-wrap items-center justify-between gap-3 rounded-24 bg-white px-6 py-5">
          <h1 className="m-0 font-display text-30 font-semibold tracking-titular text-ga-navy sm:text-36">
            ¿Quiénes somos?
          </h1>
          <Link
            href="/"
            className="inline-flex h-11 items-center rounded-full bg-ga-verde px-5 text-15 font-semibold text-white no-underline hover:bg-ga-verde-oscuro"
          >
            Volver al inicio
          </Link>
        </header>

        <section className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 lg:gap-5">
          {INTEGRANTES.map((integrante) => (
            <article key={integrante.nombre} className="rounded-24 bg-white p-6 text-center lg:p-7">
              <div className="mx-auto flex h-[132px] w-[132px] items-center justify-center overflow-hidden rounded-full bg-[#E6EBEF]">
                <Image
                  src={integrante.foto}
                  alt={`Foto de perfil de ${integrante.nombre}`}
                  width={132}
                  height={132}
                  className="h-full w-full object-cover"
                />
              </div>
              <h2 className="mb-0 mt-4 font-display text-24 font-semibold text-ga-navy">{integrante.nombre}</h2>
              <div className="mt-3 h-8 w-full" aria-hidden="true" />
            </article>
          ))}
        </section>
      </div>
    </main>
  );
}
