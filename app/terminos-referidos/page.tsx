import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { BotonImprimir } from "@/components/ui/BotonImprimir";
import { clasesBoton } from "@/components/ui/Button";
import { Logo } from "@/components/ui/Logo";
import { CORREO_CONTACTO, WHATSAPP_NUMERO } from "@/lib/config";
import { formatearPesos } from "@/lib/referidos/codigo";
import { cargarProgramaReferidos } from "@/lib/referidos/servidor";
import {
  aplicarValores,
  FECHA_TERMINOS_REFERIDOS,
  SECCIONES_TERMINOS_REFERIDOS,
  VERSION_TERMINOS_REFERIDOS,
} from "@/lib/referidos/terminos";

export const metadata: Metadata = {
  title: "Términos del programa de referidos · Cooperativa Green Alliance",
};

const PARRAFO = "m-0 text-15 leading-150 text-ga-texto-2 lg:text-17 lg:leading-155 print:text-[11pt] print:leading-normal";
const H2 = "m-0 text-20 font-semibold leading-125 text-ga-navy lg:text-24 print:text-[14pt]";

function PorDefinir() {
  return <span className="italic underline decoration-dotted">Por definir</span>;
}

/** Convierte «[[PD]]» en «Por definir» discreto (igual que /politica-de-datos). */
function Texto({ t }: { t: string }) {
  const partes = t.split("[[PD]]");
  return (
    <>
      {partes.map((parte, i) => (
        <span key={i}>
          {parte}
          {i < partes.length - 1 ? <PorDefinir /> : null}
        </span>
      ))}
    </>
  );
}

/**
 * /terminos-referidos: términos y condiciones del programa de referidos
 * (pedido de Sebas, 2026-12-02). BORRADOR para revisión jurídica
 * (lib/referidos/terminos.ts). Pública: la enlazan el formulario de
 * afiliación y el cuadro del código en /cuenta. La meta y el monto salen de
 * la configuración vigente.
 */
export default async function TerminosReferidosPage() {
  await connection();
  const programa = await cargarProgramaReferidos();
  const valores = { meta: programa.meta, monto: formatearPesos(programa.monto) };

  return (
    <div className="min-h-dvh bg-ga-superficie">
      <header className="flex items-center justify-between gap-3 border-b border-ga-linea px-6 pb-5 pt-6 lg:h-19 lg:px-14 lg:py-0 print:border-0 print:px-0">
        <Link href="/" aria-label="Ir al inicio" className="block h-11 w-logo min-w-0 shrink">
          <Logo tone="dark" />
        </Link>
      </header>
      <main id="contenido" tabIndex={-1} className="flex flex-col gap-8 px-6 py-6 md:mx-auto md:max-w-2xl lg:py-12 print:max-w-none print:px-0 print:py-4">
        <div className="flex flex-col gap-3">
          <h1 className="m-0 text-28 font-semibold leading-115 text-ga-navy lg:text-40 lg:leading-110 print:text-[20pt]">
            Términos y condiciones del programa de referidos
          </h1>
          <p className={PARRAFO}>
            Ingresa a {programa.meta} compañeros con tu código de referido y gana un bono de{" "}
            {formatearPesos(programa.monto)}.
          </p>
          <p className={PARRAFO}>
            Versión {VERSION_TERMINOS_REFERIDOS}, del {FECHA_TERMINOS_REFERIDOS}.
          </p>
          <p className="m-0 rounded-14 border border-ga-linea px-4 py-3 text-14 font-semibold text-ga-texto-2 print:border-0 print:px-0">
            Documento en revisión jurídica: puede cambiar antes de su versión definitiva.
          </p>
          {!programa.activo ? (
            <p className="m-0 rounded-14 bg-ga-verde-claro px-4 py-3 text-14 font-semibold text-ga-navy">
              El programa no está recibiendo referidos nuevos en este momento.
            </p>
          ) : null}
          <div className="print:hidden">
            <BotonImprimir className={clasesBoton("secundario", "w-full px-6 md:w-auto")}>Descargar en PDF</BotonImprimir>
          </div>
        </div>

        {SECCIONES_TERMINOS_REFERIDOS.map((s) => (
          <section key={s.titulo} className="flex flex-col gap-3">
            <h2 className={H2}>{s.titulo}</h2>
            {s.parrafos.map((p, i) => (
              <p key={i} className={PARRAFO}>
                <Texto t={aplicarValores(p, valores)} />
              </p>
            ))}
          </section>
        ))}

        <section className="flex flex-col gap-3">
          <h2 className={H2}>12. Contacto</h2>
          <p className={PARRAFO}>
            Para preguntas sobre el Programa: WhatsApp {WHATSAPP_NUMERO} o{" "}
            <a className="enlace font-semibold" href={`mailto:${CORREO_CONTACTO}`}>
              {CORREO_CONTACTO}
            </a>
            .
          </p>
        </section>
      </main>
    </div>
  );
}
