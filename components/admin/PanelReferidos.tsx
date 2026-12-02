"use client";

import { useActionState, useState } from "react";
import {
  actualizarBonoReferido,
  configurarReferidos,
  type EstadoAccionReferidos,
} from "@/app/admin/referidos/actions";
import type { ConfigReferidos, EstadoBono } from "@/lib/admin/referidos";
import { cx } from "@/components/ui/cx";
import { BotonAdmin, CampoAdmin, CLASE_CONTROL_ADMIN, EntradaAdmin } from "./CamposAdmin";

const INICIAL: EstadoAccionReferidos = {};
const CLASE_AREA = cx(CLASE_CONTROL_ADMIN, "h-auto min-h-20 resize-y py-3 leading-140");

function Resultado({ estado }: { estado: EstadoAccionReferidos }) {
  if (!estado.error && !estado.mensaje) return null;
  return (
    <p
      role="status"
      aria-live="polite"
      className={cx("m-0 text-14", estado.error ? "font-semibold text-admin-rojo-2" : "text-admin-verde-2")}
    >
      {estado.error ?? estado.mensaje}
    </p>
  );
}

/** Encender/apagar el programa, meta y monto. */
export function ConfiguracionReferidos({ config }: { config: ConfigReferidos }) {
  const [estado, accion] = useActionState(configurarReferidos, INICIAL);

  return (
    <section aria-labelledby="ref-config-titulo" className="flex flex-col gap-3.5 rounded-20 bg-admin-superficie p-5.5">
      <h2 id="ref-config-titulo" className="m-0 text-12 font-semibold text-admin-texto-3">
        Programa de referidos
      </h2>
      <p className="m-0 text-16 font-semibold text-admin-texto">
        {config.activo
          ? `Encendido: ${config.meta} referidos válidos = bono de $${config.monto.toLocaleString("es-CO")}.`
          : "Apagado: el registro no pide código y los asociados no ven su cuadro."}
      </p>
      <p className="m-0 text-14 leading-145 text-admin-texto-2">
        Un referido cuenta cuando su proceso ejecutivo llega a «Operando», sigue activo y no tiene un retiro anticipado
        atendido. Cada asociado gana el bono una sola vez. Si apaga el programa, los bonos ya ganados y los referidos ya
        registrados se mantienen. Si cambia la meta o el monto, los bonos ya creados no cambian.
      </p>
      <form action={accion} noValidate className="flex flex-col gap-3">
        <label className="flex items-center gap-2.5 text-15 font-semibold text-admin-texto">
          <input type="checkbox" name="activo" defaultChecked={config.activo} className="h-5 w-5 accent-[var(--ga-admin-verde)]" />
          Programa encendido
        </label>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <CampoAdmin id="ref-meta" label="Meta (referidos válidos)" ayuda="De 1 a 50.">
            {(p) => <EntradaAdmin {...p} name="meta" type="number" min={1} max={50} defaultValue={config.meta} />}
          </CampoAdmin>
          <CampoAdmin id="ref-monto" label="Monto del bono (pesos)" ayuda="Hasta 50.000.000.">
            {(p) => <EntradaAdmin {...p} name="monto" inputMode="numeric" defaultValue={String(config.monto)} />}
          </CampoAdmin>
        </div>
        <BotonAdmin textoCargando="Guardando…" className="self-start">
          Guardar
        </BotonAdmin>
        <Resultado estado={estado} />
      </form>
    </section>
  );
}

type Paso = { estado: "verificado" | "pagado" | "anulado" | "por_revisar"; boton: string; etiqueta: string; ayuda: string; obligatorio: boolean; variante: "verde" | "borde" | "rojo" };

const PASOS: Record<EstadoBono, Paso[]> = {
  por_revisar: [
    {
      estado: "verificado",
      boton: "Verificar referidos",
      etiqueta: "Forma de pago acordada con el asociado",
      ayuda: "Ej.: transferencia a su Nequi, acordado por WhatsApp el 5 de enero. De 3 a 300 caracteres.",
      obligatorio: true,
      variante: "verde",
    },
    { estado: "anulado", boton: "Anular", etiqueta: "Motivo", ayuda: "De 3 a 500 caracteres.", obligatorio: true, variante: "rojo" },
  ],
  verificado: [
    {
      estado: "pagado",
      boton: "Marcar como pagado",
      etiqueta: "Referencia o nota del pago (opcional)",
      ayuda: "Ej.: número de comprobante. Hasta 500 caracteres.",
      obligatorio: false,
      variante: "verde",
    },
    { estado: "anulado", boton: "Anular", etiqueta: "Motivo", ayuda: "De 3 a 500 caracteres.", obligatorio: true, variante: "rojo" },
  ],
  anulado: [
    {
      estado: "por_revisar",
      boton: "Reabrir",
      etiqueta: "Motivo para reabrir",
      ayuda: "De 3 a 500 caracteres.",
      obligatorio: true,
      variante: "borde",
    },
  ],
  pagado: [],
};

/** Acciones sobre el bono de un asociado: verificar (forma de pago), pagar, anular o reabrir. */
export function AccionesBono({ asociadoId, estadoBono }: { asociadoId: string; estadoBono: EstadoBono }) {
  const [estado, accion] = useActionState(actualizarBonoReferido, INICIAL);
  const [abierto, setAbierto] = useState<Paso | null>(null);
  const pasos = PASOS[estadoBono];
  if (pasos.length === 0) return null;

  return (
    <div className="flex flex-col gap-2.5">
      {abierto ? (
        <form action={accion} noValidate className="flex flex-col gap-2.5">
          <input type="hidden" name="asociado_id" value={asociadoId} />
          <input type="hidden" name="estado" value={abierto.estado} />
          <CampoAdmin id={`bono-${asociadoId}`} label={abierto.etiqueta} ayuda={abierto.ayuda}>
            {(p) => <textarea {...p} name="texto" rows={2} maxLength={500} required={abierto.obligatorio} className={CLASE_AREA} />}
          </CampoAdmin>
          <div className="flex flex-wrap gap-2">
            <BotonAdmin variante={abierto.variante} textoCargando="Guardando…">
              {abierto.boton}
            </BotonAdmin>
            <button
              type="button"
              onClick={() => setAbierto(null)}
              className="h-11 rounded-full px-4 text-14 font-semibold text-admin-texto-2 hover:text-admin-texto"
            >
              Cancelar
            </button>
          </div>
        </form>
      ) : (
        <div className="flex flex-wrap gap-2">
          {pasos.map((p) => (
            <button
              key={p.estado}
              type="button"
              onClick={() => setAbierto(p)}
              className={cx(
                "h-10 rounded-full px-4 text-14 font-semibold transition-colors duration-200",
                p.variante === "verde" && "bg-admin-verde text-admin-fondo hover:opacity-90",
                p.variante === "rojo" && "text-admin-rojo-2 shadow-[inset_0_0_0_1px_var(--ga-admin-borde)] hover:bg-admin-rojo-fondo",
                p.variante === "borde" && "text-admin-texto shadow-[inset_0_0_0_1px_var(--ga-admin-borde)] hover:bg-white/[.06]",
              )}
            >
              {p.boton}
            </button>
          ))}
        </div>
      )}
      <Resultado estado={estado} />
    </div>
  );
}
