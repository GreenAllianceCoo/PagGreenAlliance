"use client";

import Link from "next/link";
import { useActionState } from "react";
import { atenderAlertaAutomatica, type EstadoMarcarAlerta } from "@/app/admin/alertas/actions";
import type { FilaAlertaAutomatica as Fila } from "@/lib/admin/alertasAutomaticas";
import { IconoWhatsapp } from "@/components/ui/Iconos";
import { BotonAdmin } from "./CamposAdmin";

const INICIAL: EstadoMarcarAlerta = {};

const BOTON_SECUNDARIO =
  "flex h-11.5 items-center gap-2 rounded-full px-4 text-14 font-semibold text-admin-texto no-underline shadow-[inset_0_0_0_1px_var(--ga-admin-borde)] hover:bg-white/[.06]";

/** Fila de una alerta automática: quién, qué pasa y qué hacer (abrir, WhatsApp, «Marcar atendida»). */
export function FilaAlertaAutomatica({ fila }: { fila: Fila }) {
  const [estado, despachar] = useActionState(atenderAlertaAutomatica, INICIAL);
  return (
    <div className="flex flex-col gap-3 border-b border-admin-borde-sutil px-5 py-4 last:border-0 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="flex flex-wrap items-center gap-2 text-15 font-semibold text-white">
          {fila.nombre}
          {fila.urgente ? (
            <span className="rounded-full bg-admin-rojo-fondo px-2.5 py-0.5 text-12 font-semibold text-admin-rojo-2">
              {fila.tipo === "cumpleanos" ? "Hoy" : "Urgente"}
            </span>
          ) : null}
        </span>
        <span className="text-13 text-admin-texto-3">{fila.detalle}</span>
        {estado.error ? (
          <span role="alert" className="text-13 font-semibold text-admin-rojo-2">
            {estado.error}
          </span>
        ) : null}
      </div>
      <form action={despachar} className="flex shrink-0 flex-wrap items-center gap-2">
        <input type="hidden" name="clave" value={fila.clave} />
        {fila.whatsappUrl ? (
          <a
            href={fila.whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Escribir a ${fila.nombre} por WhatsApp`}
            className={BOTON_SECUNDARIO}
          >
            <IconoWhatsapp tamano={17} />
            <span className="hidden sm:inline">WhatsApp</span>
          </a>
        ) : null}
        <Link href={fila.enlace.href} className={BOTON_SECUNDARIO}>
          {fila.enlace.texto}
        </Link>
        {fila.atendible ? <BotonAdmin textoCargando="Marcando…">Marcar atendida</BotonAdmin> : null}
      </form>
    </div>
  );
}
