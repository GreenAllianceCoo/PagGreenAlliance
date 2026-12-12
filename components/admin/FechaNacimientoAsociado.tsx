"use client";

import { useActionState, useState } from "react";
import { useAvisoGuardado } from "@/components/admin/AvisoGuardado";
import { guardarFechaNacimiento, type EstadoFechaNacimiento } from "@/app/admin/asociados/nacimiento-actions";
import { formatearFechaLarga } from "@/lib/fechas";
import { BotonAdmin, SelectAdmin } from "./CamposAdmin";

const INICIAL: EstadoFechaNacimiento = {};

const MESES = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];

type Props = { asociadoId: string; fecha: string | null; anioActual: number };

/**
 * «Fecha de nacimiento» (solo admin) en la ficha del asociado, para la alerta de
 * cumpleaños. Tres listas (día, mes, año): Safari 12 no tiene selector de fecha.
 */
export function FechaNacimientoAsociado({ asociadoId, fecha, anioActual }: Props) {
  const [abierto, setAbierto] = useState(false);
  const [estado, accion] = useActionState(async (previo: EstadoFechaNacimiento, datos: FormData) => {
    const r = await guardarFechaNacimiento(previo, datos);
    if (r.mensaje) setAbierto(false);
    return r;
  }, INICIAL);
  useAvisoGuardado(estado.mensaje);
  const [anio, mes, dia] = fecha ? fecha.split("-") : ["", "", ""];
  const anios = Array.from({ length: anioActual - 16 - 1930 + 1 }, (_, i) => anioActual - 16 - i);

  return (
    <section aria-labelledby={`titulo-nacimiento-${asociadoId}`} className="flex flex-col gap-3 rounded-20 bg-admin-superficie p-5.5">
      <h2 id={`titulo-nacimiento-${asociadoId}`} className="m-0 text-12 font-semibold text-admin-texto-3">
        Fecha de nacimiento
      </h2>
      <p className="m-0 text-15 font-semibold text-admin-texto">
        {fecha ? formatearFechaLarga(fecha) : "Sin fecha"}
      </p>
      <p className="m-0 text-13 text-admin-texto-3">Con la fecha, Alertas te avisa de su cumpleaños una semana antes.</p>
      {estado.mensaje && !abierto ? (
        <p role="status" className="m-0 text-14 font-semibold text-admin-verde">
          {estado.mensaje}
        </p>
      ) : null}
      {!abierto ? (
        <button
          type="button"
          onClick={() => setAbierto(true)}
          className="flex h-11.5 items-center justify-center self-start rounded-full px-5 text-14 font-semibold shadow-[inset_0_0_0_1px_var(--ga-admin-borde)] hover:bg-white/[.06]"
        >
          {fecha ? "Cambiar fecha" : "Agregar fecha"}
        </button>
      ) : (
        <form action={accion} className="flex flex-col gap-3">
          <input type="hidden" name="asociadoId" value={asociadoId} />
          <div className="flex flex-wrap gap-2">
            <label className="flex flex-col gap-1 text-13 text-admin-texto-3">
              Día
              <SelectAdmin name="dia" defaultValue={dia ? String(Number(dia)) : ""} className="w-24">
                <option value="">—</option>
                {Array.from({ length: 31 }, (_, i) => (
                  <option key={i + 1} value={String(i + 1)}>
                    {i + 1}
                  </option>
                ))}
              </SelectAdmin>
            </label>
            <label className="flex flex-col gap-1 text-13 text-admin-texto-3">
              Mes
              <SelectAdmin name="mes" defaultValue={mes ? String(Number(mes)) : ""} className="w-40">
                <option value="">—</option>
                {MESES.map((m, i) => (
                  <option key={m} value={String(i + 1)}>
                    {m}
                  </option>
                ))}
              </SelectAdmin>
            </label>
            <label className="flex flex-col gap-1 text-13 text-admin-texto-3">
              Año
              <SelectAdmin name="anio" defaultValue={anio} className="w-28">
                <option value="">—</option>
                {anios.map((a) => (
                  <option key={a} value={String(a)}>
                    {a}
                  </option>
                ))}
              </SelectAdmin>
            </label>
          </div>
          {estado.error ? (
            <p role="alert" className="m-0 text-13 font-semibold text-admin-rojo-2">
              {estado.error}
            </p>
          ) : null}
          <p className="m-0 text-12 text-admin-texto-3">Deja las tres en «—» para quitar la fecha.</p>
          <div className="flex flex-wrap gap-2">
            <BotonAdmin textoCargando="Guardando…">Guardar</BotonAdmin>
            <button
              type="button"
              onClick={() => setAbierto(false)}
              className="flex h-11.5 items-center rounded-full px-5 text-14 font-semibold text-admin-texto-3 hover:bg-white/[.06]"
            >
              Cancelar
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
