"use client";

import { useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import { ListaConvenios } from "@/components/pantallas/ListaConvenios";
import { IconoCheck, IconoConvenios, IconoMas, IconoVolver } from "@/components/ui/Iconos";
import { CarneVirtual } from "@/components/ui/CarneVirtual";
import { CamposSolicitud, formatoCOP } from "@/components/cuenta/CamposSolicitud";
import { TarjetaTope } from "@/components/cuenta/TarjetaTope";
import { EncabezadoAsesor } from "@/components/asesor/EncabezadoAsesor";
import { TarjetaReferidos, type DatosTarjetaReferidos } from "@/components/cuenta/TarjetaReferidos";
import { SorteoDelMes, type SorteoDelMesProps } from "@/components/sorteo/SorteoDelMes";
import { MONTO_MINIMO, opcionesCredito, type OpcionCredito, type PorcentajeCredito } from "@/lib/credito";
import type { Convenio } from "@/lib/convenios";
import {
  CLIENTE_DEMO,
  INSTITUCIONES_DEMO,
  gradosDemoDeInstitucion,
  paquetesDeGradoDemo,
  topeMaximoDemo,
  type CodigoGrado,
  type PaqueteDemo,
} from "@/lib/asesor/datosDemo";
import { TEXTO_SIN_CUPO_CORTO, type GradoCatalogo } from "@/lib/gradosCatalogo";
import type { CodigoInstitucion } from "@/lib/validaciones/instituciones";

/**
 * /admin/demo (pedido de Sebas, 2026-12-04): además del simulador, la demo se
 * ve como /cuenta del asociado: nombre y foto de Quiénes somos del admin en el
 * carné, sorteo, cuadro de referidos y banda del ganador. Nada se guarda.
 */
export type VistaAsociadoDemo = {
  nombre: string;
  fotoUrl: string;
  sorteo: SorteoDelMesProps;
  referidos: DatosTarjetaReferidos | null;
  ganadorSorteo: { mesTexto: string; grado: string; nombre: string } | null;
};

type CuentaDemoProps = {
  nombreAsesor: string;
  /** `grados_credito` agrupado por grado, leído en el servidor. `null` si no se pudo leer (RS-08: no hay cifras de respaldo). */
  paquetesPorGrado: Record<CodigoGrado, PaqueteDemo[]> | null;
  /** §13.3: catálogo `grados` (con institución y grupo de crédito) para el selector Policía / Ejército. [] = no se pudo leer. */
  catalogoGrados: GradoCatalogo[];
  /** Los mismos convenios de la página principal y de /cuenta (tabla `convenios`), para que la demo no se desactualice. */
  convenios: Convenio[];
  /** Server Action de «Salir» (misma del resto de /asesor). */
  accionSalir?: (formData: FormData) => void;
  /** Encabezado propio (p. ej. el de /admin); si falta, el del asesor. */
  encabezado?: ReactNode;
  /** A dónde vuelven la flecha y el botón, con su texto (por defecto, «Volver a Mis clientes» → /asesor). */
  volver?: { href: string; texto: string };
  /**
   * Título/subtítulo de la franja ámbar «Modo demostración» (pieza 2c/3h).
   * Los valores por defecto son los de la pieza 3h (admin): sirven tal cual
   * para /asesor/demo y /admin/demo sin que cada página tenga que repetirlos.
   */
  tituloDemo?: string;
  subtituloDemo?: string;
  /** Solo /admin/demo: lo que hace que la demo se vea como /cuenta del asociado. */
  vistaAsociado?: VistaAsociadoDemo;
};

const VOLVER_ASESOR = { href: "/asesor", texto: "Volver a Mis clientes" };

/**
 * Cuenta de demostración del asesor (spec-fase-2.md §5): «se ve igual que
 * /cuenta de un asociado, con datos de ejemplo». No hay maqueta propia: usa
 * los mismos tokens y tarjetas que Cuenta.tsx (que no se puede editar), en
 * un componente nuevo. NUNCA llama a Supabase: es 100% estado local (los
 * convenios y los cupos los lee la página en el servidor).
 */
export function CuentaDemo({
  nombreAsesor,
  paquetesPorGrado,
  catalogoGrados,
  convenios,
  accionSalir,
  encabezado,
  volver = VOLVER_ASESOR,
  tituloDemo = "Modo demostración",
  subtituloDemo = "Nada de lo que hagas aquí se guarda",
  vistaAsociado,
}: CuentaDemoProps) {
  const nombreTitular = vistaAsociado?.nombre ?? CLIENTE_DEMO.nombre;
  const sinDatos = paquetesPorGrado === null || catalogoGrados.length === 0;
  // §13.3: la institución define los grados; el grado define el cupo (por su grupo de crédito).
  const [institucion, setInstitucion] = useState<CodigoInstitucion>("policia");
  const gradosDisponibles = useMemo(
    () => gradosDemoDeInstitucion(catalogoGrados, institucion),
    [catalogoGrados, institucion],
  );
  const [grado, setGrado] = useState<string>(() => gradosDemoDeInstitucion(catalogoGrados, "policia")[0]?.codigo ?? "");
  const nombreGrado = gradosDisponibles.find((g) => g.codigo === grado)?.nombre ?? grado;
  const paquetes = useMemo(
    () => paquetesDeGradoDemo(catalogoGrados, paquetesPorGrado, grado),
    [catalogoGrados, paquetesPorGrado, grado],
  );
  // Sin la fila de 50 % o la de 100 % no se pueden calcular los 6 porcentajes: se trata como sin cupo.
  const sinCupo = !sinDatos && opcionesCredito(paquetes).length === 0;
  const tope = topeMaximoDemo(paquetes);

  const [mostrarFormulario, setMostrarFormulario] = useState(false);
  // Pieza 3t: sin porcentaje elegido de entrada; «Enviar solicitud de ejemplo» queda apagado hasta elegirlo.
  // Mismos 6 porcentajes (50 a 100 %, de 10 en 10) que ve el asociado en /cuenta/solicitar.
  const [porcentaje, setPorcentaje] = useState<PorcentajeCredito | null>(null);
  const [monto, setMonto] = useState(() => opcionesCredito(paquetes)[0]?.montoMaximo ?? MONTO_MINIMO);
  const [enviando, setEnviando] = useState(false);
  const [confirmada, setConfirmada] = useState(false);

  function cambiarInstitucion(nueva: CodigoInstitucion) {
    setInstitucion(nueva);
    // El grado elegido ya no aplica a la otra institución: se pasa al primero de la lista.
    cambiarGrado(gradosDemoDeInstitucion(catalogoGrados, nueva)[0]?.codigo ?? "");
    setMostrarFormulario(false);
  }

  function cambiarGrado(nuevo: string) {
    setGrado(nuevo);
    const nuevosPaquetes = paquetesDeGradoDemo(catalogoGrados, paquetesPorGrado, nuevo);
    setPorcentaje(null);
    setMonto(opcionesCredito(nuevosPaquetes)[0]?.montoMaximo ?? MONTO_MINIMO);
    setConfirmada(false);
  }

  function elegirPorcentaje(opcion: OpcionCredito) {
    setPorcentaje(opcion.porcentaje);
    setMonto(opcion.montoMaximo);
  }

  // Nada de esto llama a Supabase ni inserta: es una confirmación simulada.
  function enviarSolicitudDemo() {
    setEnviando(true);
    setTimeout(() => {
      setEnviando(false);
      setConfirmada(true);
    }, 500);
  }

  return (
    // Marco ámbar de 4 px «siempre visible» (pieza 2c, DECISIONES): recuerda en
    // TODA la pantalla que nada de esto se guarda. Reemplaza la franja azul
    // simple que había antes (pieza 3h, «Backend: ninguno»): mismo componente,
    // mismo cambio para las 3 cuentas fantasma (asesor y admin).
    <div className="min-h-dvh bg-ga-fondo-suave ring-4 ring-inset ring-ga-ambar">
      {/* Banner «Modo demostración»: pegado arriba (siempre visible al hacer scroll),
          con «Salir de la demo» al alcance del pulgar derecho. */}
      <div className="sticky top-0 z-40 flex items-center justify-between gap-3 bg-ga-ambar px-4 py-2.5 text-ga-texto lg:px-5">
        <span className="flex flex-col leading-125">
          <strong className="text-15 font-semibold">{tituloDemo}</strong>
          <span className="text-13 font-semibold">{subtituloDemo}</span>
        </span>
        <Link
          href={volver.href}
          className="inline-flex h-11 shrink-0 items-center whitespace-nowrap rounded-full bg-ga-texto px-4 text-14 font-semibold text-ga-fondo-suave no-underline"
        >
          Salir de la demo
        </Link>
      </div>

      {encabezado ?? <EncabezadoAsesor nombre={nombreAsesor} accionSalir={accionSalir} />}

      <main id="contenido" tabIndex={-1} className="flex flex-col gap-4 px-5 pb-6 pt-4 md:mx-auto md:max-w-2xl lg:max-w-none lg:gap-6 lg:px-14 lg:py-10">
        <div className="flex items-center gap-3">
          <Link
            href={volver.href}
            aria-label={volver.texto}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-ga-superficie text-ga-navy"
          >
            <IconoVolver tamano={22} grosor={1.8} />
          </Link>
          {/* Fase 2: el título es el nombre, sin saludo. */}
          <h1 className="m-0 font-display text-30 font-semibold text-ga-navy lg:text-44">{nombreTitular}</h1>
        </div>

        {vistaAsociado?.ganadorSorteo ? (
          <p
            role="status"
            className="m-0 flex items-center gap-2.5 rounded-20 bg-ga-ambar-fondo px-4 py-3 text-15 font-semibold text-ga-ambar-texto lg:px-5 lg:text-16"
          >
            <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full bg-ga-ambar" />
            <span>
              Ganador del sorteo de {vistaAsociado.ganadorSorteo.mesTexto}: {vistaAsociado.ganadorSorteo.grado}{" "}
              {vistaAsociado.ganadorSorteo.nombre}
            </span>
          </p>
        ) : null}

        <div className="flex flex-col gap-4 rounded-28 bg-ga-superficie p-5 lg:flex-row lg:gap-6 lg:p-6">
          {/* Selector segmentado Policía / Ejército: radios nativos (flechas del teclado y lector de pantalla). */}
          <fieldset className="m-0 flex flex-1 flex-col gap-1.5 border-0 p-0">
            <legend className="mb-1.5 p-0 text-15 font-semibold">Institución del cliente</legend>
            <div role="radiogroup" aria-label="Institución del cliente" className="grid grid-cols-2 gap-1 rounded-full bg-ga-fondo-suave p-1 lg:max-w-xs">
              {INSTITUCIONES_DEMO.map((i) => (
                <label key={i.codigo} className="cursor-pointer">
                  <input
                    type="radio"
                    name="institucion-demo"
                    value={i.codigo}
                    checked={institucion === i.codigo}
                    onChange={() => cambiarInstitucion(i.codigo)}
                    className="peer sr-only"
                  />
                  <span className="flex min-h-11 items-center justify-center rounded-full px-4 text-15 font-semibold text-ga-texto-2 transition-colors peer-checked:bg-ga-verde peer-checked:text-white peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ga-verde">
                    {i.nombre}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <label className="flex flex-1 flex-col gap-1.5">
            <span className="text-15 font-semibold">Grado del cliente</span>
            <Select
              value={grado}
              onChange={(e) => cambiarGrado(e.target.value)}
              aria-label="Grado del cliente"
              className="lg:max-w-xs"
            >
              {gradosDisponibles.map((g) => (
                <option key={g.codigo} value={g.codigo}>
                  {g.nombre}
                </option>
              ))}
            </Select>
          </label>
        </div>

        <div className="flex flex-col gap-4 lg:grid lg:grid-cols-3 lg:gap-6">
          <section className="flex flex-col gap-4 rounded-28 bg-ga-superficie p-5 lg:col-span-2 lg:gap-5.5 lg:p-8">
            {!mostrarFormulario ? (
              <>
                <h2 className="m-0 font-display text-18 font-semibold lg:text-24">Tu solicitud</h2>
                {sinDatos ? (
                  <p role="alert" className="m-0 text-14 font-semibold text-ga-error">
                    No pudimos cargar los topes de crédito. Recarga la página; si sigue igual, avisa al equipo técnico.
                  </p>
                ) : sinCupo ? (
                  <p role="status" className="m-0 text-15 leading-150 text-ga-texto-2">
                    {TEXTO_SIN_CUPO_CORTO}: este grado todavía no tiene cupo de crédito.
                  </p>
                ) : (
                  <p className="m-0 text-15 leading-150 text-ga-texto-2">
                    Así ve el cliente su cuenta antes de pedir un crédito. Prueba «Nueva solicitud».
                  </p>
                )}
                <Button
                  onClick={() => setMostrarFormulario(true)}
                  disabled={sinDatos || sinCupo}
                  className="gap-2 lg:self-start lg:px-9"
                >
                  Nueva solicitud
                </Button>
              </>
            ) : confirmada ? (
              <div className="flex flex-col items-start gap-3">
                <span
                  aria-hidden="true"
                  className="flex h-12 w-12 items-center justify-center rounded-full bg-ga-verde-tint text-ga-verde"
                >
                  <IconoCheck tamano={24} grosor={2} />
                </span>
                <h2 className="m-0 font-display text-18 font-semibold lg:text-24">Solicitud de ejemplo enviada</h2>
                <p className="m-0 text-15 leading-150 text-ga-texto-2">
                  Esto es una simulación: no se guardó ninguna solicitud real. Monto de ejemplo{" "}
                  {formatoCOP(monto)} al {porcentaje} %.
                </p>
                <Button
                  variante="secundario"
                  onClick={() => {
                    setConfirmada(false);
                    setMostrarFormulario(false);
                  }}
                  className="lg:px-9"
                >
                  Volver
                </Button>
              </div>
            ) : (
              <form
                className="flex flex-col gap-5"
                onSubmit={(e) => {
                  e.preventDefault();
                  enviarSolicitudDemo();
                }}
              >
                <h2 className="m-0 font-display text-18 font-semibold lg:text-24">Solicita tu crédito</h2>
                <CamposSolicitud
                  paquetes={paquetes}
                  gradoNombre={nombreGrado}
                  porcentaje={porcentaje}
                  monto={monto}
                  onPorcentaje={elegirPorcentaje}
                  onMonto={setMonto}
                />

                <div className="flex flex-col gap-3 sm:flex-row">
                  <Button disabled={porcentaje === null} cargando={enviando} textoCargando="Enviando…" className="lg:self-start lg:px-9">
                    Enviar solicitud de ejemplo
                  </Button>
                  <Button
                    type="button"
                    variante="secundario"
                    onClick={() => setMostrarFormulario(false)}
                    className="lg:self-start lg:px-9"
                  >
                    Cancelar
                  </Button>
                </div>
              </form>
            )}
          </section>

          <div className="flex flex-col gap-4">
            <TarjetaTope
              tope={sinCupo ? TEXTO_SIN_CUPO_CORTO : formatoCOP(tope)}
              etiqueta={`Tope disponible para el grado ${nombreGrado}`}
            />
            {vistaAsociado ? (
              // Mismos accesos de /cuenta (Cuenta.tsx, ColumnaLateral); «Nueva solicitud» abre el simulador.
              <nav aria-label="Accesos" className="grid grid-cols-2 gap-3 lg:grid-cols-1">
                <button
                  type="button"
                  onClick={() => setMostrarFormulario(true)}
                  disabled={sinDatos || sinCupo}
                  className="flex flex-col gap-2.5 rounded-16 bg-ga-superficie p-4.5 text-left text-15 font-semibold text-ga-texto hover:bg-ga-verde-tint disabled:cursor-not-allowed disabled:bg-ga-linea-suave disabled:text-ga-deshabilitado-texto lg:flex-row lg:items-center lg:gap-3 lg:p-5 lg:text-16"
                >
                  <IconoMas grosor={1.8} className="text-ga-verde" />
                  Nueva solicitud
                </button>
                <a
                  href="#convenios-ejemplo"
                  className="flex flex-col gap-2.5 rounded-16 bg-ga-superficie p-4.5 text-15 font-semibold text-ga-texto no-underline hover:bg-ga-verde-tint lg:hidden"
                >
                  <IconoConvenios grosor={1.8} className="text-ga-verde" />
                  Convenios
                </a>
                <SorteoDelMes {...vistaAsociado.sorteo} />
              </nav>
            ) : null}
            <ButtonLink href={volver.href} variante="terciario" className="gap-2">
              {volver.texto}
            </ButtonLink>
            <p className="m-0 text-center text-14 leading-150 text-ga-texto-3">
              Nada de lo que hagas aquí se guarda ni se envía.
            </p>
          </div>
        </div>

        {/* Carné (pieza 2b/3u): el mismo de /cuenta, con los datos de ejemplo. */}
        <CarneVirtual
          nombre={nombreTitular}
          fotoUrl={vistaAsociado?.fotoUrl ?? null}
          cedula={CLIENTE_DEMO.cedula}
          grado={nombreGrado}
          institucion={INSTITUCIONES_DEMO.find((i) => i.codigo === institucion)?.nombre}
          activo
          hrefQr={null}
          hrefConvenios="#convenios-ejemplo"
        />

        {vistaAsociado?.referidos ? <TarjetaReferidos datos={vistaAsociado.referidos} demo /> : null}

        <section id="convenios-ejemplo" className="flex flex-col gap-4 rounded-28 bg-ga-superficie p-5 lg:px-8 lg:py-7">
          <h2 className="m-0 font-display text-18 font-semibold lg:text-22">{vistaAsociado ? "Tus convenios" : "Convenios"}</h2>
          <ListaConvenios convenios={convenios} variante="cuenta" />
        </section>

        {vistaAsociado ? null : (
        <section className="flex flex-col gap-4 rounded-28 bg-ga-superficie p-5 lg:px-8 lg:py-7">
          <h2 className="m-0 font-display text-18 font-semibold lg:text-22">Datos del cliente (ejemplo)</h2>
          <dl className="m-0 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="flex flex-col gap-0.5 rounded-12 bg-ga-fondo-suave p-3.5">
              <dt className="text-14 text-ga-texto-3">Nombre</dt>
              <dd className="m-0 text-16 font-semibold text-ga-texto">{CLIENTE_DEMO.nombre}</dd>
            </div>
            <div className="flex flex-col gap-0.5 rounded-12 bg-ga-fondo-suave p-3.5">
              <dt className="text-14 text-ga-texto-3">Cédula</dt>
              <dd className="m-0 text-16 font-semibold text-ga-texto">{CLIENTE_DEMO.cedula}</dd>
            </div>
            <div className="flex flex-col gap-0.5 rounded-12 bg-ga-fondo-suave p-3.5">
              <dt className="text-14 text-ga-texto-3">Institución · Grado</dt>
              <dd className="m-0 text-16 font-semibold text-ga-texto">
                {INSTITUCIONES_DEMO.find((i) => i.codigo === institucion)?.nombre} · {nombreGrado}
              </dd>
            </div>
          </dl>
        </section>
        )}
      </main>
    </div>
  );
}
