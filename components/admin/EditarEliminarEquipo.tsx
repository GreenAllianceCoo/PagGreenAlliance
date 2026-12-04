"use client";

import { useActionState, useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal, useFormStatus } from "react-dom";
import {
  editarAsesor,
  eliminarAsesor,
  type EstadoEditarAsesor,
  type EstadoEliminarAsesor,
} from "@/app/admin/asesores/actions";
import { Modal } from "@/components/ui/Modal";
import { dimensionesObjetivo } from "@/lib/afiliacion/comprimirFoto";
import { FOTO_EQUIPO_POR_DEFECTO, MAX_DESCRIPCION_PUBLICA, PESO_MAXIMO_FOTO_EQUIPO } from "@/lib/equipo/fotos";
import { BotonEnviar } from "./BotonEnviar";

const CLASE_CAMPO =
  "h-12 w-full rounded-12 bg-ga-fondo-suave px-3.5 text-16 text-ga-texto shadow-[inset_0_0_0_1px_var(--ga-borde)] outline-none focus-visible:shadow-[inset_0_0_0_1.5px_var(--ga-verde)] aria-[invalid=true]:shadow-[inset_0_0_0_1.5px_var(--ga-error)]";
const CLASE_AREA =
  "min-h-24 w-full resize-none rounded-12 bg-ga-fondo-suave p-3 text-16 leading-140 text-ga-texto shadow-[inset_0_0_0_1px_var(--ga-borde)] outline-none focus-visible:shadow-[inset_0_0_0_1.5px_var(--ga-verde)] aria-[invalid=true]:shadow-[inset_0_0_0_1.5px_var(--ga-error)]";
const CLASE_BOTON_BORDE =
  "flex h-11 items-center justify-center rounded-full px-4 text-13 font-semibold text-admin-texto shadow-[inset_0_0_0_1px_var(--ga-admin-borde)] hover:bg-white/[.06] disabled:opacity-60";
const CLASE_BOTON_PELIGRO =
  "flex h-11 items-center justify-center rounded-full px-4 text-13 font-semibold text-admin-rojo-2 shadow-[inset_0_0_0_1px_var(--ga-admin-rojo)] hover:bg-white/[.06] disabled:opacity-60";
const CLASE_CANCELAR =
  "flex h-11.5 items-center justify-center rounded-full px-6 text-15 font-semibold text-ga-texto shadow-[inset_0_0_0_1px_var(--ga-borde)]";

export type PersonaEditable = {
  id: string;
  nombre: string;
  rol: "asesor" | "secretario";
  telefono: string | null;
  descripcion: string | null;
  fotoUrl: string | null;
  mostrarEnQuienesSomos: boolean;
  clientes: number;
};

type Props = {
  persona: PersonaEditable;
  /** Quienes pueden recibir sus clientes (atienden, activos), sin la propia persona. */
  receptores: { valor: string; etiqueta: string }[];
};

/** «Editar» y «Eliminar» de alguien del equipo en /admin/asesores (pedido de Sebas, 2026-12-04). */
export function EditarEliminarEquipo({ persona, receptores }: Props) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <ModalEditar persona={persona} />
      <ModalEliminar persona={persona} receptores={receptores.filter((r) => r.valor !== persona.id)} />
    </div>
  );
}

/** Igual que en GestionEquipo: el diálogo sale del <li> animado con transform. */
function EnPortal({ children }: { children: ReactNode }) {
  if (typeof document === "undefined") return null;
  return createPortal(children, document.body);
}

function MensajeError({ id, texto }: { id: string; texto?: string }) {
  if (!texto) return null;
  return (
    <span id={id} role="alert" className="text-13 font-semibold text-ga-error">
      {texto}
    </span>
  );
}

/** Reduce la foto a 800 px en JPEG (0,85) en el navegador; si algo falla, deja la original. */
async function reducirFoto(archivo: File): Promise<File> {
  try {
    const bitmap = await createImageBitmap(archivo);
    const { ancho, alto } = dimensionesObjetivo(bitmap.width, bitmap.height, 800);
    const lienzo = document.createElement("canvas");
    lienzo.width = ancho;
    lienzo.height = alto;
    const contexto = lienzo.getContext("2d");
    if (!contexto) return archivo;
    contexto.drawImage(bitmap, 0, 0, ancho, alto);
    bitmap.close?.();
    const blob = await new Promise<Blob | null>((resolver) => lienzo.toBlob(resolver, "image/jpeg", 0.85));
    if (!blob) return archivo;
    return new File([blob], "foto.jpg", { type: "image/jpeg" });
  } catch {
    return archivo;
  }
}

function ModalEditar({ persona }: { persona: PersonaEditable }) {
  const [abierto, setAbierto] = useState(false);
  const [estado, accion] = useActionState<EstadoEditarAsesor, FormData>(editarAsesor, {});
  const [vista, setVista] = useState<string | null>(null);
  const [quitarFoto, setQuitarFoto] = useState(false);
  const [errorFoto, setErrorFoto] = useState<string | undefined>();
  const [descripcion, setDescripcion] = useState(persona.descripcion ?? "");
  const archivoRef = useRef<File | null>(null);
  const inputFotoRef = useRef<HTMLInputElement>(null);
  const tituloId = `equipo-editar-${persona.id}`;
  const e = estado.errores ?? {};

  useEffect(() => {
    return () => {
      if (vista) URL.revokeObjectURL(vista);
    };
  }, [vista]);

  async function alElegirFoto(ev: React.ChangeEvent<HTMLInputElement>) {
    const elegido = ev.target.files?.[0];
    setErrorFoto(undefined);
    if (!elegido) return;
    if (!["image/jpeg", "image/png"].includes(elegido.type) && !elegido.type.startsWith("image/")) {
      setErrorFoto("Elige una imagen JPG o PNG.");
      return;
    }
    const reducido = await reducirFoto(elegido);
    if (reducido.size > PESO_MAXIMO_FOTO_EQUIPO) {
      setErrorFoto("La foto pesa más de 2 MB. Elige otra.");
      return;
    }
    archivoRef.current = reducido;
    setQuitarFoto(false);
    setVista(URL.createObjectURL(reducido));
  }

  function enviar(formData: FormData) {
    formData.delete("fotoArchivo");
    if (archivoRef.current) formData.set("foto", archivoRef.current);
    accion(formData);
  }

  const fotoMostrada = quitarFoto ? FOTO_EQUIPO_POR_DEFECTO : (vista ?? persona.fotoUrl ?? FOTO_EQUIPO_POR_DEFECTO);
  const tieneFoto = !quitarFoto && Boolean(vista || persona.fotoUrl);

  return (
    <>
      <button type="button" onClick={() => setAbierto(true)} className={CLASE_BOTON_BORDE}>
        Editar
        <span className="sr-only"> a {persona.nombre}</span>
      </button>
      <EnPortal>
        <Modal abierto={abierto && !estado.mensaje} onCerrar={() => setAbierto(false)} tituloId={tituloId} variante="centrado">
          <form action={enviar} noValidate className="flex flex-col gap-4 text-ga-texto">
            <input type="hidden" name="perfilId" value={persona.id} />
            <input type="hidden" name="quitarFoto" value={quitarFoto ? "true" : "false"} />
            <h2 id={tituloId} className="m-0 pr-12 font-display text-22 font-semibold">
              Editar a {persona.nombre}
            </h2>

            <div className="flex items-center gap-4">
              {/* eslint-disable-next-line @next/next/no-img-element -- vista previa local (blob:) o foto del bucket público */}
              <img
                src={fotoMostrada}
                alt=""
                width={72}
                height={72}
                className="h-[72px] w-[72px] shrink-0 rounded-full bg-[#E6EBEF] object-cover"
              />
              <div className="flex flex-col items-start gap-1.5">
                <span id={`${tituloId}-foto-titulo`} className="text-14 font-semibold">
                  Foto para «Quiénes somos»
                </span>
                <input
                  ref={inputFotoRef}
                  id={`${tituloId}-foto`}
                  name="fotoArchivo"
                  type="file"
                  accept="image/jpeg,image/png"
                  onChange={alElegirFoto}
                  aria-labelledby={`${tituloId}-foto-titulo`}
                  aria-invalid={errorFoto || e.foto ? true : undefined}
                  aria-describedby={errorFoto || e.foto ? `${tituloId}-foto-error` : undefined}
                  className="peer sr-only"
                />
                <label
                  htmlFor={`${tituloId}-foto`}
                  className="flex h-10 cursor-pointer items-center rounded-full px-4 text-14 font-semibold text-ga-texto shadow-[inset_0_0_0_1px_var(--ga-borde)] hover:bg-ga-fondo-suave peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-ga-verde"
                >
                  {tieneFoto ? "Cambiar foto" : "Subir foto"}
                </label>
                {tieneFoto ? (
                  <button
                    type="button"
                    onClick={() => {
                      archivoRef.current = null;
                      setVista(null);
                      setQuitarFoto(true);
                      if (inputFotoRef.current) inputFotoRef.current.value = "";
                    }}
                    className="text-13 font-semibold text-ga-texto-2 underline underline-offset-2"
                  >
                    Quitar foto
                  </button>
                ) : null}
                <MensajeError id={`${tituloId}-foto-error`} texto={errorFoto ?? e.foto} />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor={`${tituloId}-nombre`} className="text-14 font-semibold">
                Nombre completo
              </label>
              <input
                id={`${tituloId}-nombre`}
                name="nombre"
                defaultValue={persona.nombre}
                maxLength={120}
                autoComplete="off"
                aria-invalid={e.nombre ? true : undefined}
                aria-describedby={e.nombre ? `${tituloId}-nombre-error` : undefined}
                className={CLASE_CAMPO}
              />
              <MensajeError id={`${tituloId}-nombre-error`} texto={e.nombre} />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor={`${tituloId}-telefono`} className="text-14 font-semibold">
                Celular <span className="font-medium text-ga-texto-3">(opcional)</span>
              </label>
              <input
                id={`${tituloId}-telefono`}
                name="telefono"
                inputMode="numeric"
                defaultValue={persona.telefono ?? ""}
                maxLength={16}
                autoComplete="off"
                aria-invalid={e.telefono ? true : undefined}
                aria-describedby={e.telefono ? `${tituloId}-telefono-error` : undefined}
                className={CLASE_CAMPO}
              />
              <MensajeError id={`${tituloId}-telefono-error`} texto={e.telefono} />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor={`${tituloId}-descripcion`} className="text-14 font-semibold">
                Descripción <span className="font-medium text-ga-texto-3">(se ve en «Quiénes somos», opcional)</span>
              </label>
              <textarea
                id={`${tituloId}-descripcion`}
                name="descripcion"
                rows={3}
                maxLength={MAX_DESCRIPCION_PUBLICA}
                value={descripcion}
                onChange={(ev) => setDescripcion(ev.target.value)}
                aria-invalid={e.descripcion ? true : undefined}
                aria-describedby={`${tituloId}-descripcion-ayuda${e.descripcion ? ` ${tituloId}-descripcion-error` : ""}`}
                className={CLASE_AREA}
              />
              <span id={`${tituloId}-descripcion-ayuda`} className="text-12 text-ga-texto-3">
                {descripcion.length} / {MAX_DESCRIPCION_PUBLICA}
              </span>
              <MensajeError id={`${tituloId}-descripcion-error`} texto={e.descripcion} />
            </div>

            {persona.rol === "asesor" ? (
              <label className="flex items-center gap-2.5 text-15">
                <input
                  type="checkbox"
                  name="mostrar"
                  defaultChecked={persona.mostrarEnQuienesSomos}
                  className="h-5 w-5 accent-[var(--ga-verde)]"
                />
                Mostrar en «Embajadores» de la página Quiénes somos
              </label>
            ) : (
              <input type="hidden" name="mostrar" value={persona.mostrarEnQuienesSomos ? "true" : "false"} />
            )}

            <MensajeError id={`${tituloId}-error`} texto={estado.error} />
            <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
              <button type="button" onClick={() => setAbierto(false)} className={CLASE_CANCELAR}>
                Cancelar
              </button>
              <BotonEnviar textoCargando="Guardando…" className="px-7">
                Guardar cambios
              </BotonEnviar>
            </div>
          </form>
        </Modal>
      </EnPortal>
    </>
  );
}

/** Botón rojo de confirmación (el primario de la app es verde: aquí la acción es destructiva). */
function BotonEliminar() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="flex h-13.5 items-center justify-center rounded-full bg-ga-error px-7 text-17 font-semibold text-white transition-opacity hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ga-error disabled:cursor-not-allowed disabled:opacity-60"
    >
      {pending ? "Eliminando…" : "Sí, eliminar"}
    </button>
  );
}

function ModalEliminar({ persona, receptores }: Props) {
  const [abierto, setAbierto] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [estado, accion] = useActionState<EstadoEliminarAsesor, FormData>(eliminarAsesor, {});
  const tituloId = `equipo-eliminar-${persona.id}`;
  const e = estado.errores ?? {};
  const motivoRef = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (e.motivo) motivoRef.current?.focus();
  }, [e.motivo]);

  return (
    <>
      <button type="button" onClick={() => setAbierto(true)} className={CLASE_BOTON_PELIGRO}>
        Eliminar
        <span className="sr-only"> a {persona.nombre}</span>
      </button>
      <EnPortal>
        <Modal abierto={abierto && !estado.mensaje} onCerrar={() => setAbierto(false)} tituloId={tituloId} variante="centrado">
          <form action={accion} noValidate className="flex flex-col gap-4 text-ga-texto">
            <input type="hidden" name="perfilId" value={persona.id} />
            <h2 id={tituloId} className="m-0 pr-12 font-display text-22 font-semibold">
              ¿Eliminar a {persona.nombre} del equipo?
            </h2>
            <p className="m-0 text-15 leading-150 text-ga-texto-2">
              Perderá el acceso al panel y dejará de aparecer en el formulario de afiliación y en «Quiénes somos». Sus pagos
              de comisión y su historial se conservan. El motivo queda registrado.
            </p>

            {persona.clientes > 0 ? (
              <div className="flex flex-col gap-1.5">
                <label htmlFor={`${tituloId}-receptor`} className="text-14 font-semibold">
                  Tiene {persona.clientes} {persona.clientes === 1 ? "cliente" : "clientes"}. ¿A quién se los pasamos?
                </label>
                <select
                  id={`${tituloId}-receptor`}
                  name="reasignarA"
                  defaultValue={receptores[0]?.valor ?? "ninguno"}
                  aria-invalid={e.reasignarA ? true : undefined}
                  aria-describedby={e.reasignarA ? `${tituloId}-receptor-error` : undefined}
                  className={CLASE_CAMPO}
                >
                  {receptores.map((r) => (
                    <option key={r.valor} value={r.valor}>
                      {r.etiqueta}
                    </option>
                  ))}
                  <option value="ninguno">Dejarlos sin asesor por ahora</option>
                </select>
                <MensajeError id={`${tituloId}-receptor-error`} texto={e.reasignarA} />
              </div>
            ) : (
              <input type="hidden" name="reasignarA" value="ninguno" />
            )}

            <div className="flex flex-col gap-1.5">
              <label htmlFor={`${tituloId}-motivo`} className="text-14 font-semibold">
                Motivo <span className="font-medium text-ga-texto-3">(obligatorio · 5 a 300 caracteres)</span>
              </label>
              <textarea
                ref={motivoRef}
                id={`${tituloId}-motivo`}
                name="motivo"
                rows={3}
                required
                maxLength={300}
                value={motivo}
                onChange={(ev) => setMotivo(ev.target.value)}
                aria-invalid={e.motivo ? true : undefined}
                aria-describedby={e.motivo ? `${tituloId}-motivo-error` : undefined}
                className={CLASE_AREA}
              />
              <MensajeError id={`${tituloId}-motivo-error`} texto={e.motivo} />
            </div>

            <MensajeError id={`${tituloId}-error`} texto={estado.error} />
            <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
              <button type="button" onClick={() => setAbierto(false)} className={CLASE_CANCELAR}>
                Cancelar
              </button>
              <BotonEliminar />
            </div>
          </form>
        </Modal>
      </EnPortal>
    </>
  );
}
