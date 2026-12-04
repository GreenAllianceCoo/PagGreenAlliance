"use client";

import { useActionState, useState } from "react";
import { personalizarCodigoReferido, type EstadoPersonalizar } from "@/app/cuenta/actions-referidos";
import { Button, clasesBoton } from "@/components/ui/Button";
import { IconoWhatsapp } from "@/components/ui/Iconos";
import { cx } from "@/components/ui/cx";
import {
  formatearPesos,
  LARGO_MAXIMO_CODIGO,
  normalizarCodigoReferido,
  revisarCodigoPersonalizado,
  RUTA_TERMINOS_REFERIDOS,
} from "@/lib/referidos/codigo";

export type DatosTarjetaReferidos = {
  codigo: string;
  personalizado: boolean;
  programaActivo: boolean;
  meta: number;
  monto: number;
  validos: number;
  enProceso: number;
  bonoEstado: "por_revisar" | "verificado" | "pagado" | "anulado" | null;
  bonoMonto: number | null;
  /** Enlace absoluto a /afiliacion?ref=CODIGO (lo arma el servidor). */
  enlaceRegistro: string;
};

const INICIAL: EstadoPersonalizar = {};

/** Demostración (/admin/demo): revisa el código como el de verdad, pero no llama a la base. */
async function personalizarDemo(_previo: EstadoPersonalizar, formData: FormData): Promise<EstadoPersonalizar> {
  const escrito = String(formData.get("codigo") ?? "");
  const error = revisarCodigoPersonalizado(escrito);
  return error ? { error } : { codigo: normalizarCodigoReferido(escrito) };
}

function textoBono(d: DatosTarjetaReferidos): string | null {
  const monto = formatearPesos(d.bonoMonto ?? d.monto);
  switch (d.bonoEstado) {
    case "por_revisar":
      return `¡Llegaste a la meta! La cooperativa está revisando tus referidos y te contactará para acordar contigo cómo recibir tu bono de ${monto}.`;
    case "verificado":
      return `Tus referidos fueron verificados. Tu bono de ${monto} se paga en la forma que acordaste con la cooperativa.`;
    case "pagado":
      return `Tu bono de ${monto} ya fue pagado. ¡Gracias por invitar a tus compañeros!`;
    case "anulado":
      return "Tu bono no fue aprobado. Si tienes dudas, escríbenos por WhatsApp.";
    default:
      return null;
  }
}

/**
 * Cuadro del código de referido en /cuenta, junto al carné y con su mismo
 * estilo (pedido de Sebas, 2026-12-02): código, copiar, compartir por
 * WhatsApp, avance hacia la meta y «Personalizar» (una sola vez).
 */
export function TarjetaReferidos({
  datos,
  demo = false,
}: {
  datos: DatosTarjetaReferidos;
  /** Demostración del admin: «Personalizar» se simula y no guarda nada. */
  demo?: boolean;
}) {
  const [estado, accion, guardando] = useActionState(demo ? personalizarDemo : personalizarCodigoReferido, INICIAL);
  const [editando, setEditando] = useState(false);
  const [copiado, setCopiado] = useState(false);

  // Tras personalizar, se muestra el nuevo de inmediato (revalidatePath trae el resto).
  const codigo = estado.codigo ?? datos.codigo;
  const personalizado = datos.personalizado || Boolean(estado.codigo);
  const enlace = estado.codigo ? datos.enlaceRegistro.replace(/ref=[^&]*/, `ref=${estado.codigo}`) : datos.enlaceRegistro;
  const faltan = Math.max(datos.meta - datos.validos, 0);
  const avance = Math.min(datos.validos / datos.meta, 1);
  const mensajeBono = textoBono(datos);
  const textoCompartir = `¡Afíliate a la Cooperativa Green Alliance con mi código de referido ${codigo}! Regístrate aquí: ${enlace}`;

  async function copiar() {
    try {
      await navigator.clipboard.writeText(codigo);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2500);
    } catch {
      setCopiado(false);
    }
  }

  return (
    <section
      aria-labelledby="referidos-titulo"
      className="relative flex w-full max-w-[700px] flex-col gap-4 overflow-hidden rounded-28 bg-ga-verde-oscuro p-5.5 text-white lg:p-9"
    >
      {/* Manchas decorativas (mismo lenguaje del carné) */}
      <span
        aria-hidden="true"
        className="absolute -right-[60px] -top-16 h-[170px] w-[170px] bg-ga-verde"
        style={{ borderRadius: "58% 42% 55% 45% / 48% 58% 42% 52%" }}
      />
      <span
        aria-hidden="true"
        className="absolute -bottom-[70px] -left-12 h-[140px] w-[140px] bg-ga-verde-mancha"
        style={{ borderRadius: "44% 56% 62% 38% / 52% 40% 60% 48%" }}
      />

      <div className="relative flex flex-col gap-1.5">
        <span className="text-13 font-semibold uppercase tracking-wide text-ga-menta">Código de referido</span>
        <h2 id="referidos-titulo" className="m-0 font-display text-20 font-semibold leading-125 lg:text-24">
          Ingresa a {datos.meta} compañeros con tu código y gana un bono de {formatearPesos(datos.monto)}
        </h2>
      </div>

      <div className="relative flex flex-wrap items-center gap-3">
        <span
          data-testid="codigo-referido"
          className="rounded-16 bg-white/10 px-4 py-2.5 font-display text-26 font-semibold tracking-[0.12em] lg:text-30"
        >
          {codigo}
        </span>
        <button
          type="button"
          onClick={copiar}
          className="h-11 rounded-full bg-ga-superficie px-5 text-15 font-semibold text-ga-verde-oscuro transition-colors duration-250 hover:bg-ga-menta focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          {copiado ? "¡Copiado!" : "Copiar"}
        </button>
        <a
          href={`https://wa.me/?text=${encodeURIComponent(textoCompartir)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="flex h-11 items-center gap-2 rounded-full px-5 text-15 font-semibold text-white no-underline shadow-[inset_0_0_0_1.5px_rgba(255,255,255,.6)] transition-colors duration-250 hover:bg-white/10 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          <IconoWhatsapp tamano={17} />
          Compartir
        </a>
        <span aria-live="polite" className="sr-only">
          {copiado ? "Código copiado" : ""}
        </span>
      </div>

      <div className="relative flex flex-col gap-2">
        <div className="flex items-baseline justify-between gap-3 text-15">
          <span className="font-semibold">
            {Math.min(datos.validos, datos.meta)} de {datos.meta} compañeros
          </span>
          {datos.enProceso > 0 ? (
            <span className="text-14 text-white/75">
              {datos.enProceso} en proceso
            </span>
          ) : null}
        </div>
        <div
          role="progressbar"
          aria-label="Compañeros que ya cuentan para tu bono"
          aria-valuemin={0}
          aria-valuemax={datos.meta}
          aria-valuenow={Math.min(datos.validos, datos.meta)}
          className="h-2.5 w-full overflow-hidden rounded-full bg-white/15"
        >
          <div className="h-full rounded-full bg-ga-menta transition-[width] duration-500" style={{ width: `${avance * 100}%` }} />
        </div>
        <p className="m-0 text-14 leading-145 text-white/80">
          {mensajeBono ??
            (faltan > 0
              ? `Te ${faltan === 1 ? "falta 1 compañero" : `faltan ${faltan} compañeros`}. Un compañero cuenta cuando se afilia con tu código y su proceso ya está operando.`
              : "Estamos revisando tus referidos.")}
        </p>
      </div>

      <div className="relative flex flex-col gap-3 border-t border-white/15 pt-4">
        {personalizado ? (
          <p className="m-0 text-14 text-white/75">Ya personalizaste tu código.</p>
        ) : editando ? (
          <form action={accion} noValidate className="flex flex-col gap-2.5">
            <label htmlFor="ref-nuevo" className="text-14 font-semibold">
              Tu nuevo código
            </label>
            <input
              id="ref-nuevo"
              name="codigo"
              required
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              maxLength={LARGO_MAXIMO_CODIGO + 4}
              aria-invalid={estado.error ? true : undefined}
              aria-describedby="ref-nuevo-ayuda ref-nuevo-error"
              className="h-12 rounded-14 border-0 bg-ga-superficie px-4 font-display text-18 uppercase tracking-[0.08em] text-ga-navy outline-none focus-visible:ring-2 focus-visible:ring-ga-menta"
            />
            <span id="ref-nuevo-ayuda" className="text-13 leading-145 text-white/75">
              De 4 a 12 letras o números. Solo lo puedes cambiar una vez y tu código actual ({datos.codigo}) dejará de
              funcionar.
            </span>
            {estado.error ? (
              <span id="ref-nuevo-error" role="alert" className="text-14 font-semibold text-ga-menta">
                {estado.error}
              </span>
            ) : null}
            <div className="flex flex-wrap gap-2.5">
              <Button cargando={guardando} textoCargando="Guardando…" className="h-11 bg-ga-superficie px-6 text-ga-verde-oscuro hover:bg-ga-menta">
                Guardar mi código
              </Button>
              <button
                type="button"
                onClick={() => setEditando(false)}
                className={cx(clasesBoton("terciario"), "h-11 text-white hover:text-ga-menta")}
              >
                Cancelar
              </button>
            </div>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => setEditando(true)}
            className="self-start text-15 font-semibold text-ga-menta underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            Personalizar mi código (solo una vez)
          </button>
        )}
        <a
          href={RUTA_TERMINOS_REFERIDOS}
          target="_blank"
          rel="noopener"
          className="self-start text-13 text-white/75 underline underline-offset-4 hover:text-white"
        >
          Términos y condiciones del programa de referidos
        </a>
      </div>
    </section>
  );
}
