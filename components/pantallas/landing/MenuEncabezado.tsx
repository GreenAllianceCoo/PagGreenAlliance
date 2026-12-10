"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { BotonTema } from "@/components/ui/BotonTema";

type EnlaceMenu = {
  etiqueta: string;
  href: string;
};

const ENLACES_MENU: EnlaceMenu[] = [
  { etiqueta: "Apoyos", href: "#c-apoyos" },
  { etiqueta: "Cómo funciona", href: "#c-como-funciona" },
  { etiqueta: "Convenios", href: "#c-convenios" },
  { etiqueta: "¿Quiénes somos?", href: "#c-quienes-somos" },
];

function IconoHamburguesa({ abierto }: { abierto: boolean }) {
  return (
    <span aria-hidden className="relative h-4 w-5">
      <span
        className={`absolute left-0 top-0 block h-0.5 w-5 rounded-full bg-current transition-transform duration-250 ease-ga motion-reduce:transition-none ${abierto ? "translate-y-[7px] rotate-45" : ""}`}
      />
      <span
        className={`absolute left-0 top-[7px] block h-0.5 w-5 rounded-full bg-current transition-opacity duration-250 ease-ga motion-reduce:transition-none ${abierto ? "opacity-0" : "opacity-100"}`}
      />
      <span
        className={`absolute left-0 top-[14px] block h-0.5 w-5 rounded-full bg-current transition-transform duration-250 ease-ga motion-reduce:transition-none ${abierto ? "-translate-y-[7px] -rotate-45" : ""}`}
      />
    </span>
  );
}

export function MenuEncabezado({ desdePagina = false }: { desdePagina?: boolean }) {
  const [abierto, setAbierto] = useState(false);
  const contenedorRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!abierto) {
      return;
    }

    const cerrarSiEsFuera = (event: MouseEvent | TouchEvent) => {
      const objetivo = event.target as Node | null;
      if (contenedorRef.current && objetivo && !contenedorRef.current.contains(objetivo)) {
        setAbierto(false);
      }
    };

    const cerrarConEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setAbierto(false);
      }
    };

    document.addEventListener("mousedown", cerrarSiEsFuera);
    document.addEventListener("touchstart", cerrarSiEsFuera);
    document.addEventListener("keydown", cerrarConEscape);

    return () => {
      document.removeEventListener("mousedown", cerrarSiEsFuera);
      document.removeEventListener("touchstart", cerrarSiEsFuera);
      document.removeEventListener("keydown", cerrarConEscape);
    };
  }, [abierto]);

  return (
    <div ref={contenedorRef} className="relative z-30">
      <button
        type="button"
        aria-label={abierto ? "Cerrar menú principal" : "Abrir menú principal"}
        aria-expanded={abierto}
        onClick={() => setAbierto((valorActual) => !valorActual)}
        className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-ga-navy/15 bg-ga-superficie text-ga-navy transition-colors duration-250 ease-ga hover:bg-ga-fondo-suave focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ga-verde motion-reduce:transition-none lg:h-11 lg:w-11"
      >
        <IconoHamburguesa abierto={abierto} />
      </button>

      <div
        className={`absolute left-0 top-[calc(100%+10px)] w-[250px] max-w-[80vw] overflow-hidden rounded-20 border border-ga-navy/10 bg-ga-superficie p-2 shadow-[0_20px_40px_rgba(20,33,43,0.12)] transition-all duration-300 ease-ga motion-reduce:transition-none ${
          abierto ? "pointer-events-auto translate-y-0 opacity-100" : "pointer-events-none -translate-y-1.5 opacity-0"
        }`}
      >
        <ul className="m-0 flex list-none flex-col gap-1 p-0">
          {ENLACES_MENU.map((enlace, indice) => (
            <li
              key={enlace.etiqueta}
              className={`transition-all duration-300 ease-ga motion-reduce:transition-none ${
                abierto ? "translate-y-0 opacity-100" : "translate-y-1 opacity-0"
              }`}
              style={{ transitionDelay: abierto ? `${60 + indice * 45}ms` : "0ms" }}
            >
              {enlace.href.startsWith("#") ? (
                <a
                  href={desdePagina && enlace.href.startsWith("#") ? `/${enlace.href}` : enlace.href}
                  onClick={() => setAbierto(false)}
                  className="block rounded-14 px-4 py-2.5 text-16 font-semibold text-ga-navy no-underline transition-all duration-250 ease-ga hover:translate-x-0.5 hover:bg-ga-fondo-suave hover:text-ga-verde focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ga-verde motion-reduce:transition-none"
                >
                  {enlace.etiqueta}
                </a>
              ) : (
                <Link
                  href={desdePagina && enlace.href.startsWith("#") ? `/${enlace.href}` : enlace.href}
                  onClick={() => setAbierto(false)}
                  className="block rounded-14 px-4 py-2.5 text-16 font-semibold text-ga-navy no-underline transition-all duration-250 ease-ga hover:translate-x-0.5 hover:bg-ga-fondo-suave hover:text-ga-verde focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ga-verde motion-reduce:transition-none"
                >
                  {enlace.etiqueta}
                </Link>
              )}
            </li>
          ))}
          {/* Celular: el sol/luna vive aquí para que el encabezado tenga espacio
              para Ingresar y Afíliate (pedido de Sebas). */}
          <li
            className={`mt-1 border-t border-ga-linea pt-1 transition-all duration-300 ease-ga motion-reduce:transition-none sm:hidden ${
              abierto ? "translate-y-0 opacity-100" : "translate-y-1 opacity-0"
            }`}
            style={{ transitionDelay: abierto ? `${60 + ENLACES_MENU.length * 45}ms` : "0ms" }}
          >
            <BotonTema variante="fila" />
          </li>
        </ul>
      </div>
    </div>
  );
}
