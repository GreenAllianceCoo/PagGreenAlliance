"use client";

import { useActionState, useEffect } from "react";
import { cambiarReferidoSolicitud, type EstadoAccionAfiliacion } from "@/app/admin/afiliaciones/actions";
import { BotonAdmin, CampoAdmin, EntradaAdmin } from "./CamposAdmin";

const VACIO: EstadoAccionAfiliacion = {};

export type ReferidoDeSolicitud = {
  /** Código guardado en la solicitud (null = sin código). */
  codigo: string | null;
  /** Nombre del afiliado dueño del código (null si no hay o ya no existe). */
  nombreReferente: string | null;
  /** Solo admin y con la solicitud pendiente o contactada. */
  editable: boolean;
};

/**
 * «Código de referido» en la ficha de la solicitud (20261202000000): muestra
 * quién lo refirió y, si se puede, deja agregar, corregir o quitar el código.
 */
export function ReferidoSolicitud({
  solicitudId,
  referido,
  onGuardado,
}: {
  solicitudId: string;
  referido: ReferidoDeSolicitud;
  onGuardado: (mensaje: string) => void;
}) {
  const [estado, accion] = useActionState(cambiarReferidoSolicitud, VACIO);

  useEffect(() => {
    if (estado.mensaje) onGuardado(estado.mensaje);
  }, [estado.mensaje, onGuardado]);

  return (
    <div className="flex flex-col gap-2.5 rounded-16 bg-admin-superficie-2 p-4">
      <span className="text-12 font-semibold text-admin-texto-3">Código de referido</span>
      <p className="m-0 text-14 font-semibold">
        {referido.codigo
          ? `${referido.codigo}${referido.nombreReferente ? ` · ${referido.nombreReferente}` : ""}`
          : "Sin código de referido"}
      </p>
      {referido.editable ? (
        <form action={accion} noValidate className="flex flex-col gap-2.5">
          <input type="hidden" name="id" value={solicitudId} />
          <CampoAdmin
            id="ref-solicitud"
            label={referido.codigo ? "Corregir el código" : "Agregar un código"}
            ayuda="Déjelo vacío y guarde para quitarlo. Al aprobar, el referido pasa a la cuenta del asociado."
            error={estado.error}
          >
            {(p) => (
              <EntradaAdmin
                {...p}
                name="codigo_referido"
                defaultValue={referido.codigo ?? ""}
                maxLength={20}
                autoComplete="off"
                spellCheck={false}
                className="uppercase"
              />
            )}
          </CampoAdmin>
          <BotonAdmin textoCargando="Guardando…" className="self-start">
            Guardar código
          </BotonAdmin>
        </form>
      ) : null}
    </div>
  );
}
