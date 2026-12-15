"use client";

import { useActionState, useEffect, useId, useState, type ChangeEvent } from "react";
import { Button } from "@/components/ui/Button";
import { cx } from "@/components/ui/cx";
import { Field } from "@/components/ui/Field";
import { IconoCheck } from "@/components/ui/Iconos";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { SelectBusqueda } from "@/components/ui/SelectBusqueda";
import type { EstadoCambioCuenta } from "@/app/cuenta/actions-cuenta-bancaria";
import {
  buscarEntidades,
  NOMBRE_TIPO_CUENTA,
  OPCIONES_ENTIDAD,
  pasosCuentaNomina,
  TIPOS_CUENTA_BANCO,
  type TipoCuentaBanco,
} from "@/lib/afiliacion/entidades";
import { textoCuentaNomina, type ResumenCuentaNomina } from "@/lib/cuentaNomina";
import { erroresPorCampo } from "@/lib/validaciones/comunes";
import { esquemaCambioCuenta, type CampoCambioCuenta } from "@/lib/validaciones/perfil";

export type AccionCambioCuenta = (previo: EstadoCambioCuenta, formData: FormData) => Promise<EstadoCambioCuenta>;

const ESTADO_INICIAL: EstadoCambioCuenta = {};

const aOpcion = (o: (typeof OPCIONES_ENTIDAD)[number]) => ({
  valor: o.valor,
  etiqueta: o.etiqueta,
  destacada: o.grupo === "otra",
});

function alEscribirSoloDigitos(evento: ChangeEvent<HTMLInputElement>) {
  const limpio = evento.target.value.replace(/\D/g, "");
  if (limpio !== evento.target.value) evento.target.value = limpio;
}

/** Formulario del modal: entidad → tipo → número (misma cascada que /afiliacion). */
function FormularioCuenta({
  accion,
  onCambiada,
  onCerrar,
  tituloId,
}: {
  accion: AccionCambioCuenta;
  onCambiada: (cuenta: ResumenCuentaNomina | null) => void;
  onCerrar: () => void;
  tituloId: string;
}) {
  const [entidad, setEntidad] = useState("");
  const [tipo, setTipo] = useState<TipoCuentaBanco | "">("");
  const [estado, despachar, enviando] = useActionState(
    async (previo: EstadoCambioCuenta, formData: FormData): Promise<EstadoCambioCuenta> => {
      // Mismo esquema zod que el servidor: errores al instante, sin ir a la red.
      const local = esquemaCambioCuenta.safeParse({
        nomina_entidad: String(formData.get("nomina_entidad") ?? ""),
        nomina_entidad_otra: String(formData.get("nomina_entidad_otra") ?? ""),
        nomina_tipo: String(formData.get("nomina_tipo") ?? ""),
        nomina_numero: String(formData.get("nomina_numero") ?? ""),
      });
      if (!local.success) return { errores: erroresPorCampo<CampoCambioCuenta>(local.error) };
      const resultado = await accion(previo, formData);
      if (resultado.ok) onCambiada(resultado.cuenta ?? null);
      return resultado;
    },
    ESTADO_INICIAL,
  );
  const errores = estado.errores ?? {};
  const pasos = pasosCuentaNomina(entidad);

  // Foco al primer campo con error.
  useEffect(() => {
    const primero = (["nomina_entidad", "nomina_entidad_otra", "nomina_tipo", "nomina_numero"] as const).find(
      (c) => estado.errores?.[c],
    );
    if (primero) document.getElementsByName(primero)[0]?.focus?.();
  }, [estado]);

  if (estado.ok) {
    return (
      <div className="flex flex-col items-center gap-3 text-center motion-safe:animate-ga-aparecer">
        <span className="self-start text-12 font-semibold text-ga-texto-3">Listo</span>
        <span
          aria-hidden="true"
          className="flex h-13 w-13 items-center justify-center rounded-full bg-ga-verde-claro text-ga-verde"
        >
          <IconoCheck tamano={26} grosor={3} />
        </span>
        <h2 id={tituloId} role="status" className="m-0 font-display text-18 font-semibold text-ga-navy">
          Cambiamos tu cuenta bancaria
        </h2>
        {estado.cuenta ? (
          <p className="m-0 text-15 font-semibold text-ga-texto">{textoCuentaNomina(estado.cuenta)}</p>
        ) : null}
        <p className="m-0 text-14 leading-150 text-ga-texto-2">
          Le avisamos a la cooperativa. Tus próximos pagos llegarán a esta cuenta.
        </p>
        <button
          type="button"
          onClick={onCerrar}
          className="mt-1 flex h-12 w-full items-center justify-center rounded-full border-1.5 border-ga-navy bg-ga-superficie text-14 font-semibold text-ga-navy hover:bg-ga-fondo-suave"
        >
          Cerrar
        </button>
      </div>
    );
  }

  return (
    <form action={despachar} className="flex flex-col gap-3.5" noValidate>
      <span className="text-12 font-semibold text-ga-texto-3">Cuenta bancaria</span>
      <h2 id={tituloId} className="m-0 pr-8 font-display text-18 font-semibold text-ga-navy">
        Cambiar tu cuenta bancaria
      </h2>
      <p className="m-0 text-14 leading-150 text-ga-texto-2">
        Aquí te llegan tus pagos. Revisa bien los datos: le avisaremos a la cooperativa del cambio.
      </p>

      <Field id="cb-entidad" label="Entidad bancaria" error={errores.nomina_entidad}>
        {(control) => (
          <SelectBusqueda
            {...control}
            name="nomina_entidad"
            etiquetaLista="Entidades"
            opciones={OPCIONES_ENTIDAD.map(aOpcion)}
            filtrar={(texto) => buscarEntidades(texto).map(aOpcion)}
            valor={entidad}
            onCambio={setEntidad}
            placeholder="Busca tu banco o billetera"
          />
        )}
      </Field>

      {pasos.pideNombreOtra ? (
        <Field
          id="cb-otra"
          label="Nombre de la entidad"
          error={errores.nomina_entidad_otra}
          className="motion-safe:animate-ga-aparecer"
        >
          {(control) => <Input {...control} name="nomina_entidad_otra" placeholder="Escribe el nombre…" maxLength={60} />}
        </Field>
      ) : null}

      {pasos.pideTipo ? (
        <div
          role="radiogroup"
          aria-labelledby="cb-tipo-etiqueta"
          className="motion-safe:animate-ga-aparecer flex flex-col gap-1.5"
        >
          <span id="cb-tipo-etiqueta" className="text-15 font-semibold">
            Tipo de cuenta
          </span>
          <div className="grid grid-cols-2 gap-2">
            {TIPOS_CUENTA_BANCO.map((t) => (
              <label
                key={t}
                className={cx(
                  "flex h-13 cursor-pointer items-center justify-center rounded-12 border-1.5 text-15 transition-colors duration-250",
                  "focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ga-verde",
                  tipo === t
                    ? "border-ga-verde bg-ga-verde-claro font-semibold text-ga-verde"
                    : "border-ga-borde-input bg-ga-superficie font-semibold text-ga-texto",
                  errores.nomina_tipo && tipo !== t && "border-ga-error",
                )}
              >
                <input
                  type="radio"
                  name="nomina_tipo"
                  value={t}
                  checked={tipo === t}
                  onChange={() => setTipo(t)}
                  className="sr-only"
                />
                {NOMBRE_TIPO_CUENTA[t]}
              </label>
            ))}
          </div>
          {errores.nomina_tipo ? (
            <span className="text-13 font-semibold text-ga-error">{errores.nomina_tipo}</span>
          ) : null}
        </div>
      ) : null}

      {pasos.pideNumero ? (
        <Field
          id="cb-numero"
          label={pasos.pideTipo ? "Número de cuenta" : "Número de esa billetera (tu celular)"}
          error={errores.nomina_numero}
          className="motion-safe:animate-ga-aparecer"
        >
          {(control) => (
            <Input
              {...control}
              name="nomina_numero"
              inputMode="numeric"
              autoComplete="off"
              placeholder={pasos.pideTipo ? "De 6 a 20 dígitos" : "3001234567"}
              onChange={alEscribirSoloDigitos}
            />
          )}
        </Field>
      ) : null}
      {entidad && !pasos.pideTipo && pasos.pideNumero ? (
        <span className="text-13 text-ga-texto-3">Con una billetera no se pregunta el tipo de cuenta.</span>
      ) : null}

      {estado.error ? (
        <p role="alert" className="m-0 text-13 font-semibold text-ga-error">
          {estado.error}
        </p>
      ) : null}
      <Button cargando={enviando} textoCargando="Guardando…" className="h-12.5 text-15">
        Guardar cuenta nueva
      </Button>
      <button
        type="button"
        onClick={onCerrar}
        className="flex min-h-11 items-center justify-center text-center text-14 font-semibold text-ga-texto-3 hover:text-ga-navy"
      >
        Cancelar
      </button>
    </form>
  );
}

/**
 * «Cuenta bancaria» dentro de «Mis datos» (/cuenta/perfil): muestra la cuenta sin el número
 * completo y permite cambiarla. Cada cambio crea una alerta en /admin/alertas
 * (migración 20261215000000).
 */
export function CuentaBancaria({
  cuenta,
  accion,
}: {
  cuenta: ResumenCuentaNomina | null;
  accion?: AccionCambioCuenta;
}) {
  const tituloId = useId();
  const [abierto, setAbierto] = useState(false);
  // Cada vez que se abre, el formulario empieza limpio.
  const [vez, setVez] = useState(0);
  const [actual, setActual] = useState(cuenta);

  return (
    <div className="flex flex-col gap-3 border-t border-ga-linea-suave pt-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="text-15 font-semibold">Cuenta bancaria</span>
          <span className="break-words text-14 leading-150 text-ga-texto-2">
            {actual ? textoCuentaNomina(actual) : "No tienes una cuenta registrada."}
          </span>
        </div>
        {accion ? (
          <button
            type="button"
            aria-haspopup="dialog"
            onClick={() => {
              setVez((v) => v + 1);
              setAbierto(true);
            }}
            className="flex h-12 flex-none items-center justify-center rounded-full border-1.5 border-ga-navy px-5 text-14 font-semibold text-ga-navy transition-colors duration-250 hover:bg-ga-fondo-suave focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ga-verde"
          >
            {actual ? "Cambiar cuenta" : "Agregar cuenta"}
          </button>
        ) : null}
      </div>
      {accion ? (
        <Modal abierto={abierto} onCerrar={() => setAbierto(false)} tituloId={tituloId} anchoClassName="lg:max-w-[480px]">
          <FormularioCuenta
            key={vez}
            accion={accion}
            tituloId={tituloId}
            onCambiada={(nueva) => setActual(nueva)}
            onCerrar={() => setAbierto(false)}
          />
        </Modal>
      ) : null}
    </div>
  );
}
