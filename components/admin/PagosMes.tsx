"use client";

import { useActionState, useState } from "react";
import { useAvisoGuardado } from "@/components/admin/AvisoGuardado";
import {
  borrarPagoMes,
  corregirPagoMes,
  registrarPagoMes,
  type EstadoBorrarPagoMes,
  type EstadoCorregirPagoMes,
  type EstadoRegistrarPagoMes,
} from "@/app/admin/pagos/actions";
import { leerMontoPesos } from "@/lib/asesor/comisiones";
import { formatearPesos } from "@/lib/cuenta";
import { formatearFechaLarga, type FechaISO } from "@/lib/fechas";
import {
  calcularPagoMes,
  DESCUENTO_BANCO,
  fechaEntregaPago,
  nombreMes,
  PORCENTAJE_COOPERATIVA,
  type PagoMesAdmin,
} from "@/lib/pagosMes";
import { BotonAdmin, CampoAdmin, EntradaAdmin, SelectAdmin } from "./CamposAdmin";

const INICIAL_REGISTRAR: EstadoRegistrarPagoMes = {};
const INICIAL_CORREGIR: EstadoCorregirPagoMes = {};
const INICIAL_BORRAR: EstadoBorrarPagoMes = {};

/** Botón secundario de 44 px (área táctil mínima). */
const CLASE_BOTON_BORDE =
  "h-11 rounded-full px-4 text-13 font-semibold text-admin-texto shadow-[inset_0_0_0_1px_var(--ga-admin-borde)] hover:bg-white/[.06]";

/** Cuentas del pago mientras el admin escribe: recibido − banco − 30 % = lo del asociado. */
function DesgloseCalculo({ monto, fechaEntrega }: { monto: number | null; fechaEntrega: FechaISO | null }) {
  const valido = monto !== null && monto > DESCUENTO_BANCO;
  const c = valido ? calcularPagoMes(monto) : null;
  const fila = "flex items-baseline justify-between gap-3 text-14";
  return (
    <div aria-live="polite" data-testid="desglose-pago-mes" className="flex flex-col gap-1.5 rounded-14 bg-admin-fondo p-4">
      <p className={fila}>
        <span className="text-admin-texto-2">Valor recibido</span>
        <span className="whitespace-nowrap font-semibold tabular-nums text-admin-texto">{c ? formatearPesos(c.montoRecibido) : "—"}</span>
      </p>
      <p className={fila}>
        <span className="text-admin-texto-2">Banco</span>
        <span className="whitespace-nowrap tabular-nums text-admin-rojo-2">− {formatearPesos(DESCUENTO_BANCO)}</span>
      </p>
      <p className={fila}>
        <span className="text-admin-texto-2">Cooperativa ({PORCENTAJE_COOPERATIVA} % de {c ? formatearPesos(c.baseCooperativa) : "lo que queda"})</span>
        <span className="whitespace-nowrap tabular-nums text-admin-rojo-2">{c ? `− ${formatearPesos(c.descuentoCooperativa)}` : "—"}</span>
      </p>
      <p className={`${fila} mt-1 border-t border-admin-borde-sutil pt-2`}>
        <span className="font-semibold text-admin-texto">El asociado recibe</span>
        <span className="whitespace-nowrap font-display text-22 font-semibold tabular-nums text-admin-verde-2">{c ? formatearPesos(c.valorAsociado) : "—"}</span>
      </p>
      {fechaEntrega ? (
        <p className="m-0 text-13 text-admin-texto-2">
          Le llega el <strong className="text-admin-texto">{formatearFechaLarga(fechaEntrega)}</strong> (3 días hábiles contando hoy).
        </p>
      ) : null}
    </div>
  );
}

/**
 * «Pago del mes»: botón que abre el formulario para registrar lo que se recibió por el
 * desprendible de un asociado, con las cuentas en vivo y la fecha de entrega.
 */
export function BotonPagoDelMes({
  asociadoId,
  nombre,
  meses,
  mesInicial,
  hoy,
  compacto = false,
}: {
  asociadoId: string;
  nombre: string;
  meses: { valor: string; etiqueta: string }[];
  mesInicial: string;
  hoy: FechaISO;
  /** En la lista del mes: el mes ya viene elegido y no se muestra el selector. */
  compacto?: boolean;
}) {
  const [abierto, setAbierto] = useState(false);
  const [texto, setTexto] = useState("");
  const [estado, despachar] = useActionState(async (previo: EstadoRegistrarPagoMes, datos: FormData) => {
    const r = await registrarPagoMes(previo, datos);
    if (r.mensaje) {
      // Guardado: se cierra el formulario y queda el aviso junto al botón.
      setTexto("");
      setAbierto(false);
    }
    return r;
  }, INICIAL_REGISTRAR);
  useAvisoGuardado(estado.mensaje);
  const v = estado.valores;
  const monto = leerMontoPesos(texto || v?.monto || "");

  if (!abierto) {
    return (
      <div className="flex flex-col gap-2">
        <button
          type="button"
          onClick={() => setAbierto(true)}
          className="flex h-11.5 items-center justify-center self-start rounded-full bg-admin-verde px-5 text-14 font-semibold text-admin-fondo"
        >
          Pago del mes
        </button>
        {estado.mensaje ? (
          <p role="status" className="m-0 text-13 font-semibold text-admin-verde-2">
            {estado.mensaje}
          </p>
        ) : null}
      </div>
    );
  }

  const idBase = `pago-mes-${asociadoId}`;
  return (
    <form action={despachar} noValidate className="flex flex-col gap-3.5 rounded-14 bg-admin-superficie-2 p-4 motion-safe:animate-ga-formulario">
      <p className="m-0 text-14 font-semibold text-admin-texto">Pago del mes · {nombre}</p>
      <input type="hidden" name="asociadoId" value={asociadoId} />
      {compacto ? <input type="hidden" name="mes" value={mesInicial} /> : null}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {compacto ? null : (
          <CampoAdmin id={`${idBase}-mes`} label="Mes del desprendible" error={estado.errores?.mes}>
            {(c) => (
              <SelectAdmin {...c} name="mes" defaultValue={v?.mes ?? mesInicial}>
                {meses.map((m) => (
                  <option key={m.valor} value={m.valor}>
                    {m.etiqueta}
                  </option>
                ))}
              </SelectAdmin>
            )}
          </CampoAdmin>
        )}
        <CampoAdmin id={`${idBase}-monto`} label="Valor recibido" error={estado.errores?.monto}>
          {(c) => (
            <EntradaAdmin
              {...c}
              name="monto"
              inputMode="numeric"
              autoComplete="off"
              placeholder="$ 1.000.000"
              defaultValue={v?.monto}
              autoFocus
              onChange={(e) => setTexto(e.target.value)}
            />
          )}
        </CampoAdmin>
        <CampoAdmin id={`${idBase}-nota`} label="Nota (opcional)" error={estado.errores?.nota} className="sm:col-span-2">
          {(c) => <EntradaAdmin {...c} name="nota" maxLength={300} defaultValue={v?.nota} />}
        </CampoAdmin>
      </div>
      {compacto && estado.errores?.mes ? (
        <p role="alert" className="m-0 text-13 font-semibold text-admin-rojo-2">
          {estado.errores.mes}
        </p>
      ) : null}
      <DesgloseCalculo monto={monto} fechaEntrega={fechaEntregaPago(hoy)} />
      {estado.errorGeneral ? (
        <p role="alert" className="m-0 text-14 font-semibold text-admin-rojo-2">
          {estado.errorGeneral}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <BotonAdmin textoCargando="Guardando…">Guardar y avisar</BotonAdmin>
        <button type="button" onClick={() => setAbierto(false)} className="h-11.5 rounded-full px-5 text-14 font-semibold text-admin-texto-2 hover:bg-white/[.06]">
          Cancelar
        </button>
      </div>
    </form>
  );
}

function FormularioCorregir({ pago, alCerrar }: { pago: PagoMesAdmin; alCerrar: () => void }) {
  const [estado, despachar] = useActionState(corregirPagoMes, INICIAL_CORREGIR);
  useAvisoGuardado(estado.mensaje);
  const [texto, setTexto] = useState(String(pago.montoRecibido));
  return (
    <form action={despachar} noValidate className="flex flex-col gap-3 rounded-14 bg-admin-fondo p-4 motion-safe:animate-ga-formulario">
      <input type="hidden" name="pagoId" value={pago.id} />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <CampoAdmin id={`co-monto-${pago.id}`} label="Valor recibido" error={estado.errores?.monto} ayuda="La fecha de entrega no cambia.">
          {(c) => (
            <EntradaAdmin {...c} name="monto" inputMode="numeric" autoComplete="off" value={texto} onChange={(e) => setTexto(e.target.value)} autoFocus />
          )}
        </CampoAdmin>
        <CampoAdmin id={`co-nota-${pago.id}`} label="Nota" error={estado.errores?.nota}>
          {(c) => <EntradaAdmin {...c} name="nota" maxLength={300} defaultValue={pago.nota ?? ""} />}
        </CampoAdmin>
      </div>
      <DesgloseCalculo monto={leerMontoPesos(texto)} fechaEntrega={null} />
      {estado.error ? (
        <p role="alert" className="m-0 text-13 font-semibold text-admin-rojo-2">
          {estado.error}
        </p>
      ) : null}
      <p role="status" aria-live="polite" className="m-0 text-13 font-semibold text-admin-verde-2">
        {estado.mensaje}
      </p>
      <div className="flex flex-wrap gap-2">
        <BotonAdmin textoCargando="Guardando…">Guardar corrección</BotonAdmin>
        <button type="button" onClick={alCerrar} className="h-11.5 rounded-full px-5 text-14 font-semibold text-admin-texto-2 hover:bg-white/[.06]">
          Cerrar
        </button>
      </div>
    </form>
  );
}

function FormularioBorrar({ pago, alCerrar }: { pago: PagoMesAdmin; alCerrar: () => void }) {
  const [estado, despachar] = useActionState(borrarPagoMes, INICIAL_BORRAR);
  useAvisoGuardado(estado.mensaje, "Borrado");
  return (
    <form
      action={despachar}
      className="flex flex-col gap-3 rounded-14 bg-admin-fondo p-4 shadow-[inset_0_0_0_1px_var(--ga-admin-rojo-fondo)] motion-safe:animate-ga-formulario"
    >
      <input type="hidden" name="pagoId" value={pago.id} />
      <p className="m-0 text-14 text-admin-texto-2">
        ¿Borrar el pago de {nombreMes(pago.mes).toLowerCase()}? El asociado deja de verlo. Queda anotado en el registro de cambios.
      </p>
      {estado.error ? (
        <p role="alert" className="m-0 text-13 font-semibold text-admin-rojo-2">
          {estado.error}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <BotonAdmin variante="rojo" textoCargando="Borrando…">
          Sí, borrar
        </BotonAdmin>
        <button type="button" onClick={alCerrar} className="h-11.5 rounded-full px-5 text-14 font-semibold text-admin-texto-2 hover:bg-white/[.06]">
          No
        </button>
      </div>
    </form>
  );
}

/** Un pago con todos sus valores (solo el admin los ve) y sus botones Corregir / Borrar. */
export function TarjetaPagoMes({ pago, conMes = true }: { pago: PagoMesAdmin; conMes?: boolean }) {
  const [abierto, setAbierto] = useState<"corregir" | "borrar" | null>(null);
  const dato = "flex flex-col gap-0.5";
  const etiqueta = "text-12 font-semibold text-admin-texto-3";
  const valor = "text-14 font-semibold tabular-nums text-admin-texto";
  return (
    <div className="flex flex-col gap-3 border-b border-admin-borde-sutil py-3.5 last:border-0" data-testid="pago-mes">
      {conMes ? <p className="m-0 text-15 font-semibold text-admin-texto">{nombreMes(pago.mes)}</p> : null}
      <dl className="m-0 grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div className={dato}>
          <dt className={etiqueta}>Recibido</dt>
          <dd className={`m-0 ${valor}`}>{formatearPesos(pago.montoRecibido)}</dd>
        </div>
        <div className={dato}>
          <dt className={etiqueta}>Banco</dt>
          <dd className={`m-0 ${valor}`}>{formatearPesos(pago.descuentoBanco)}</dd>
        </div>
        <div className={dato}>
          <dt className={etiqueta}>Cooperativa ({pago.porcentajeCooperativa} %)</dt>
          <dd className={`m-0 ${valor}`}>{formatearPesos(pago.descuentoCooperativa)}</dd>
        </div>
        <div className={dato}>
          <dt className={etiqueta}>Para el asociado</dt>
          <dd className="m-0 text-15 font-semibold tabular-nums text-admin-verde-2">{formatearPesos(pago.valorAsociado)}</dd>
        </div>
        <div className={dato}>
          <dt className={etiqueta}>Aviso</dt>
          <dd className={`m-0 ${valor}`}>{formatearFechaLarga(pago.fechaAviso)}</dd>
        </div>
        <div className={dato}>
          <dt className={etiqueta}>Entrega</dt>
          <dd className={`m-0 ${valor}`}>{formatearFechaLarga(pago.fechaEntrega)}</dd>
        </div>
      </dl>
      {pago.nota || pago.registradoPor ? (
        <p className="m-0 text-13 text-admin-texto-3">
          {pago.nota ? `Nota: ${pago.nota}` : null}
          {pago.nota && pago.registradoPor ? " · " : null}
          {pago.registradoPor ? `Registró ${pago.registradoPor}` : null}
          {pago.corregidoPor ? ` · Corrigió ${pago.corregidoPor}` : null}
        </p>
      ) : null}
      {abierto === "corregir" ? (
        <FormularioCorregir pago={pago} alCerrar={() => setAbierto(null)} />
      ) : abierto === "borrar" ? (
        <FormularioBorrar pago={pago} alCerrar={() => setAbierto(null)} />
      ) : (
        <div className="flex flex-wrap gap-2">
          <button type="button" className={CLASE_BOTON_BORDE} onClick={() => setAbierto("corregir")}>
            Corregir
          </button>
          <button type="button" className={`${CLASE_BOTON_BORDE} text-admin-rojo-2`} onClick={() => setAbierto("borrar")}>
            Borrar
          </button>
        </div>
      )}
    </div>
  );
}
