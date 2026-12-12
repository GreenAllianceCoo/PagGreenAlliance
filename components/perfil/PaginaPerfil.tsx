import type { ReactNode } from "react";
import Link from "next/link";
import { IconoVolver } from "@/components/ui/Iconos";
import type { PerfilEquipo } from "@/lib/equipo/perfil";
import { CarneEquipo } from "./CarneEquipo";
import { FormularioPerfil } from "./FormularioPerfil";

type Props = {
  perfil: PerfilEquipo;
  /** Foto que queda si la persona quita la suya (la de la página o el avatar). */
  fotoPorDefecto: string;
  encabezado: ReactNode;
  volver: { href: string; texto: string };
};

/**
 * «Mi perfil» del equipo (admins, secretaría y asesores): carné y datos
 * editables. Fondo y tarjetas con tokens del sitio (modo claro y oscuro),
 * igual que la demostración del admin; el encabezado lo pone cada panel.
 */
export function PaginaPerfil({ perfil, fotoPorDefecto, encabezado, volver }: Props) {
  return (
    <div className="min-h-dvh bg-ga-fondo-suave text-ga-texto">
      {encabezado}
      <main id="contenido" tabIndex={-1} className="flex flex-col gap-4 px-5 pb-10 pt-4 md:mx-auto md:max-w-2xl lg:max-w-none lg:gap-6 lg:px-14 lg:py-10">
        <div className="flex items-center gap-3">
          <Link
            href={volver.href}
            aria-label={volver.texto}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-ga-superficie text-ga-navy"
          >
            <IconoVolver tamano={22} grosor={1.8} />
          </Link>
          <div className="flex flex-col">
            <h1 className="m-0 font-display text-26 font-semibold text-ga-navy lg:text-34">Mi perfil</h1>
            <span className="text-14 text-ga-texto-3">Tu carné y tus datos. Solo tú puedes cambiarlos.</span>
          </div>
        </div>
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:gap-6">
          <CarneEquipo nombre={perfil.nombre} cargo={perfil.cargo} cedula={perfil.cedula} fotoUrl={perfil.fotoUrl} />
          <FormularioPerfil perfil={perfil} fotoPorDefecto={fotoPorDefecto} />
        </div>
      </main>
    </div>
  );
}
