"use client";

import { useState } from "react";
import { cx } from "./cx";
import { IconoCandado } from "./Iconos";
import type { CodigoInstitucion } from "@/lib/validaciones/instituciones";
import {
  armarCorreoInstitucional,
  DOMINIO_INSTITUCIONAL,
  limpiarParteLocal,
  parteLocalDe,
} from "@/lib/validaciones/dominiosInstitucionales";

type Props = {
  /** Atributos de accesibilidad del Field/CampoModal (id, aria-*). */
  id: string;
  "aria-describedby"?: string;
  "aria-invalid"?: true;
  /** Nombre del campo oculto que lleva el correo COMPLETO al servidor. */
  name: string;
  /** Institución elegida; sin ella la casilla queda deshabilitada. */
  institucion: CodigoInstitucion | "";
  /** Correo inicial (no controlado). Se toma solo la parte de antes de la @. */
  valorInicial?: string | null;
  /** Modo controlado: correo completo guardado por el padre. */
  valor?: string;
  /** Modo controlado: recibe el correo completo ya armado ("" si está vacío). */
  onCambio?: (correo: string) => void;
  /** `publico` = formulario de afiliación (52 px). `modal` = ventanas del admin (48 px). */
  variante?: "publico" | "modal";
  placeholder?: string;
};

const CAJA = {
  publico:
    "h-13 rounded-12 border-1.5 border-ga-borde-input bg-ga-superficie transition-[border-color,box-shadow] duration-250 " +
    "focus-within:border-ga-verde focus-within:shadow-[0_0_0_3px_rgba(30,102,82,0.15)] " +
    "has-[[aria-invalid=true]]:border-ga-error has-[[aria-invalid=true]]:focus-within:shadow-[0_0_0_3px_rgba(179,38,30,0.12)] " +
    "has-[:disabled]:cursor-not-allowed has-[:disabled]:border-ga-linea has-[:disabled]:bg-ga-fondo-suave",
  modal:
    "h-12 rounded-12 bg-ga-fondo-suave shadow-[inset_0_0_0_1px_var(--ga-borde)] " +
    "focus-within:shadow-[inset_0_0_0_1.5px_var(--ga-verde)] has-[[aria-invalid=true]]:shadow-[inset_0_0_0_1.5px_var(--ga-error)]",
} as const;

const TEXTO = { publico: "text-17", modal: "text-16" } as const;

/**
 * Correo institucional con el dominio BLOQUEADO a la derecha: la persona
 * escribe solo lo de antes de la @ y el dominio sale de la institución
 * elegida (@correo.policia.gov.co o @ejercito.mil.co). Un campo oculto lleva
 * el correo completo; el servidor lo vuelve a validar.
 */
export function CampoCorreoInstitucional({
  id,
  name,
  institucion,
  valorInicial,
  valor,
  onCambio,
  variante = "publico",
  placeholder = "tu.usuario",
  ...aria
}: Props) {
  const [localPropio, setLocalPropio] = useState(() => parteLocalDe(valorInicial));
  const controlado = valor !== undefined;
  const local = controlado ? parteLocalDe(valor) : localPropio;
  const dominio = institucion ? DOMINIO_INSTITUCIONAL[institucion] : null;
  const completo = institucion ? armarCorreoInstitucional(local, institucion) : "";

  function alEscribir(texto: string) {
    const limpio = limpiarParteLocal(texto);
    if (controlado) {
      onCambio?.(institucion ? armarCorreoInstitucional(limpio, institucion) : limpio);
    } else {
      setLocalPropio(limpio);
      onCambio?.(institucion ? armarCorreoInstitucional(limpio, institucion) : "");
    }
  }

  return (
    <div className={cx("flex w-full min-w-0 items-stretch overflow-hidden", CAJA[variante])}>
      <input
        id={id}
        {...aria}
        type="text"
        inputMode="email"
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        maxLength={64}
        disabled={!institucion}
        value={local}
        onChange={(e) => alEscribir(e.target.value)}
        placeholder={institucion ? placeholder : "Primero elige tu institución"}
        className={cx(
          "min-w-0 flex-1 bg-transparent px-3.5 text-ga-texto outline-none placeholder:text-ga-texto-3",
          "disabled:cursor-not-allowed disabled:text-ga-deshabilitado-texto disabled:placeholder:text-ga-deshabilitado-texto",
          TEXTO[variante],
        )}
      />
      {dominio ? (
        <span
          // El dominio no se puede editar: es texto, no un campo.
          title="El dominio es fijo según tu institución"
          className={cx(
            "flex shrink-0 select-none items-center gap-1.5 border-l border-ga-linea bg-ga-fondo-suave px-2.5 font-semibold sm:px-3 text-ga-texto-2",
            variante === "publico" ? "text-14 sm:text-16" : "text-14 bg-white/60",
          )}
        >
          <IconoCandado tamano={14} className="shrink-0 text-ga-texto-3" />
          <span>@{dominio}</span>
        </span>
      ) : null}
      <input type="hidden" name={name} value={completo} />
    </div>
  );
}
