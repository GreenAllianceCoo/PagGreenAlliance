"use client";

import { useActionState, useEffect, useRef } from "react";
import { CLASES_FORM_INGRESO, PanelIngreso, PieIngresoMovil } from "@/components/ingreso/PanelIngreso";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { PasosSolicitud } from "@/components/ui/PasosSolicitud";
import { cx } from "@/components/ui/cx";
import { consultarSeguimiento, type EstadoConsultaSeguimiento } from "./actions";

const INICIAL: EstadoConsultaSeguimiento = {};

const TONO = {
  en_curso: "bg-ga-ambar-fondo-suave",
  bien: "bg-ga-verde-tint",
  mal: "bg-ga-fondo-suave",
} as const;

/** P3 · /afiliacion/estado: cédula + código de seguimiento → estado de la solicitud. */
export function FormularioSeguimiento({
  codigoInicial,
  whatsapp,
  whatsappUrl,
}: {
  codigoInicial: string;
  whatsapp: string;
  whatsappUrl: string | null;
}) {
  const [estado, accion, consultando] = useActionState(consultarSeguimiento, INICIAL);
  const resultadoRef = useRef<HTMLDivElement>(null);

  // Foco: al resultado si lo hay; si no, al primer campo con error.
  useEffect(() => {
    if (!estado.n) return;
    if (estado.resultado) resultadoRef.current?.focus();
    else if (estado.errores?.cedula) document.getElementById("cedula")?.focus();
    else if (estado.errores?.codigo) document.getElementById("codigo")?.focus();
  }, [estado]);

  const numero = whatsappUrl ? (
    <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="underline">
      {whatsapp}
    </a>
  ) : (
    whatsapp
  );
  const v = estado.valores ?? { cedula: "", codigo: codigoInicial };
  const e = estado.errores ?? {};
  const r = estado.resultado;

  return (
    <PanelIngreso
      titulo="¿Cómo va mi solicitud?"
      subtitulo="Escribe tu cédula y el código que te dimos al enviar la solicitud de afiliación."
      pie={<>Ayuda por WhatsApp {numero}</>}
      pieInterlineado={false}
      sinBarraEstado
      volverHref="/"
    >
      <div className={CLASES_FORM_INGRESO}>
        {r ? (
          <div
            ref={resultadoRef}
            tabIndex={-1}
            role="status"
            className={cx("flex flex-col gap-4 rounded-16 p-5 outline-none", TONO[r.tono])}
          >
            <h2 className="m-0 font-display text-22 font-semibold text-ga-navy lg:text-26">{r.titulo}</h2>
            <p className="m-0 text-15 leading-150 text-ga-texto-2">{r.texto}</p>
            <PasosSolicitud pasos={r.pasos} variante="cuenta" />
            {r.tono === "bien" ? (
              <ButtonLink href="/ingresar">Ingresar con mi cédula</ButtonLink>
            ) : null}
          </div>
        ) : null}

        <form action={accion} className="flex flex-col gap-5" noValidate>
          <h2 className={cx("m-0 font-display text-32 font-semibold text-ga-navy", r ? "hidden" : "hidden lg:block")}>
            Consulta tu solicitud
          </h2>
          <Field id="cedula" label="Número de cédula" tamano="lg" error={e.cedula}>
            {(control) => (
              <Input
                {...control}
                name="cedula"
                tamano="lg"
                inputMode="numeric"
                autoComplete="off"
                placeholder="Sin puntos ni espacios"
                defaultValue={v.cedula}
                key={`c-${estado.n ?? 0}`}
              />
            )}
          </Field>
          <Field
            id="codigo"
            label="Código de seguimiento"
            tamano="lg"
            error={e.codigo}
            ayuda="Aparece en la pantalla de «¡Solicitud enviada!». Ejemplo: GA-7KQ2-M9XD."
          >
            {(control) => (
              <Input
                {...control}
                name="codigo"
                tamano="lg"
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                placeholder="GA-XXXX-XXXX"
                defaultValue={v.codigo}
                key={`s-${estado.n ?? 0}`}
              />
            )}
          </Field>
          {estado.errorGeneral ? (
            <p role="alert" className="m-0 text-14 font-semibold leading-150 text-ga-error">
              {estado.errorGeneral}
            </p>
          ) : null}
          <Button type="submit" disabled={consultando} variante={r ? "secundario" : "primario"}>
            {consultando ? "Consultando…" : r ? "Consultar de nuevo" : "Consultar"}
          </Button>
        </form>
        <p className="m-0 text-14 leading-150 text-ga-texto-3">
          ¿Perdiste el código? Escríbenos por WhatsApp con tu nombre y cédula y te contamos cómo va.
        </p>
        <PieIngresoMovil interlineado={false}>Ayuda por WhatsApp {numero}</PieIngresoMovil>
      </div>
    </PanelIngreso>
  );
}
