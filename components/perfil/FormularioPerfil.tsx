"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { editarMiPerfil, type EstadoMiPerfil } from "@/lib/equipo/perfilActions";
import { recorteInicial, type Recorte } from "@/lib/equipo/recorteFoto";
import { MAX_DESCRIPCION_PUBLICA, PESO_MAXIMO_FOTO_EQUIPO } from "@/lib/equipo/fotos";
import { AcomodarFoto, cargarFoto, recortarFoto, type FotoParaAcomodar } from "@/components/admin/AcomodarFoto";
import { BotonEnviar } from "@/components/admin/BotonEnviar";
import type { PerfilEquipo } from "@/lib/equipo/perfil";

const CLASE_CAMPO =
  "h-12 w-full rounded-12 bg-ga-fondo-suave px-3.5 text-16 text-ga-texto shadow-[inset_0_0_0_1px_var(--ga-borde)] outline-none focus-visible:shadow-[inset_0_0_0_1.5px_var(--ga-verde)] aria-[invalid=true]:shadow-[inset_0_0_0_1.5px_var(--ga-error)]";
const CLASE_AREA =
  "min-h-28 w-full resize-none rounded-12 bg-ga-fondo-suave p-3 text-16 leading-140 text-ga-texto shadow-[inset_0_0_0_1px_var(--ga-borde)] outline-none focus-visible:shadow-[inset_0_0_0_1.5px_var(--ga-verde)] aria-[invalid=true]:shadow-[inset_0_0_0_1.5px_var(--ga-error)]";

function MensajeError({ id, texto }: { id: string; texto?: string }) {
  if (!texto) return null;
  return (
    <span id={id} role="alert" className="text-13 font-semibold text-ga-error">
      {texto}
    </span>
  );
}

/**
 * «Mis datos» de Mi perfil: foto (con el mismo editor para acomodarla en el
 * círculo que «Editar» en Asesores, PR 49), nombre completo, celular y
 * descripción (pedido de Sebas: que cada uno ponga su nombre completo).
 */
export function FormularioPerfil({ perfil, fotoPorDefecto }: { perfil: PerfilEquipo; fotoPorDefecto: string }) {
  const [estado, accion] = useActionState<EstadoMiPerfil, FormData>(editarMiPerfil, {});
  const [nueva, setNueva] = useState<FotoParaAcomodar | null>(null);
  const [recorte, setRecorte] = useState<Recorte | null>(null);
  const [quitarFoto, setQuitarFoto] = useState(false);
  const [errorFoto, setErrorFoto] = useState<string | undefined>();
  const [descripcion, setDescripcion] = useState(perfil.descripcion ?? "");
  const inputFotoRef = useRef<HTMLInputElement>(null);
  const e = estado.errores ?? {};
  const id = "mi-perfil";

  useEffect(() => {
    return () => {
      if (nueva) URL.revokeObjectURL(nueva.src);
    };
  }, [nueva]);

  // Guardado: la página ya trae la foto nueva; se limpia lo elegido (ajuste durante el render, sin efecto).
  const [guardadoVisto, setGuardadoVisto] = useState(estado.guardadoEn);
  if (estado.guardadoEn !== guardadoVisto) {
    setGuardadoVisto(estado.guardadoEn);
    setNueva(null);
    setRecorte(null);
    setQuitarFoto(false);
  }

  async function alElegirFoto(ev: React.ChangeEvent<HTMLInputElement>) {
    const elegido = ev.target.files?.[0];
    setErrorFoto(undefined);
    if (!elegido) return;
    if (!elegido.type.startsWith("image/")) {
      setErrorFoto("Elige una imagen JPG o PNG.");
      return;
    }
    try {
      const foto = await cargarFoto(elegido);
      setNueva(foto);
      setRecorte(recorteInicial(foto.ancho, foto.alto));
      setQuitarFoto(false);
    } catch {
      setErrorFoto("No se pudo abrir esa imagen. Elige otra JPG o PNG.");
    }
  }

  function enviar(formData: FormData) {
    formData.delete("fotoArchivo");
    if (nueva && recorte) {
      const archivo = recortarFoto(nueva, recorte);
      if (!archivo || archivo.size > PESO_MAXIMO_FOTO_EQUIPO) {
        setErrorFoto("No se pudo preparar la foto. Intenta con otra.");
        return;
      }
      formData.set("foto", archivo);
    }
    accion(formData);
  }

  const fotoMostrada = quitarFoto ? fotoPorDefecto : perfil.fotoUrl;
  const fotoPropia = !quitarFoto && (Boolean(nueva) || perfil.fotoPropia);
  const ayudaFoto = fotoPropia
    ? perfil.rol === "asesor"
      ? "Es la misma foto que se ve en «Quiénes somos»."
      : "Es la foto de tu carné."
    : "Por ahora usamos la foto que ya está en la página. Puedes cambiarla cuando quieras.";

  return (
    <section
      aria-labelledby={`${id}-titulo`}
      className="flex flex-col gap-5 rounded-28 bg-ga-superficie p-5.5 text-ga-texto shadow-pildora lg:p-[26px]"
    >
      <h2 id={`${id}-titulo`} className="m-0 font-display text-22 font-semibold text-ga-navy">
        Mis datos
      </h2>
      <form action={enviar} noValidate className="flex flex-col gap-4">
        <input type="hidden" name="quitarFoto" value={quitarFoto ? "true" : "false"} />

        {nueva && recorte ? (
          <AcomodarFoto foto={nueva} recorte={recorte} onCambio={setRecorte} idAyuda={`${id}-foto-acomodar`} />
        ) : null}

        <div className="flex items-center gap-4">
          {nueva ? null : (
            // eslint-disable-next-line @next/next/no-img-element -- bucket público o /public
            <img
              src={fotoMostrada}
              alt=""
              width={80}
              height={80}
              className="h-20 w-20 shrink-0 rounded-full bg-[#E6EBEF] object-cover"
            />
          )}
          <div className="flex min-w-0 flex-col items-start gap-1.5">
            <span id={`${id}-foto-titulo`} className="text-14 font-semibold">
              Foto de perfil
            </span>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
              <input
                key={guardadoVisto ?? 0}
                ref={inputFotoRef}
                id={`${id}-foto`}
                name="fotoArchivo"
                type="file"
                accept="image/jpeg,image/png"
                onChange={alElegirFoto}
                aria-labelledby={`${id}-foto-titulo`}
                aria-invalid={errorFoto || e.foto ? true : undefined}
                aria-describedby={`${id}-foto-ayuda${errorFoto || e.foto ? ` ${id}-foto-error` : ""}`}
                className="peer sr-only"
              />
              <label
                htmlFor={`${id}-foto`}
                className="flex h-10 cursor-pointer items-center rounded-full px-4 text-14 font-semibold text-ga-texto shadow-[inset_0_0_0_1px_var(--ga-borde)] hover:bg-ga-fondo-suave peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-ga-verde"
              >
                Cambiar foto
              </label>
              {fotoPropia ? (
                <button
                  type="button"
                  onClick={() => {
                    setNueva(null);
                    setRecorte(null);
                    setQuitarFoto(true);
                    if (inputFotoRef.current) inputFotoRef.current.value = "";
                  }}
                  className="text-13 font-semibold text-ga-texto-2 underline underline-offset-2"
                >
                  Quitar foto
                </button>
              ) : null}
            </div>
            <span id={`${id}-foto-ayuda`} className="text-13 leading-140 text-ga-texto-3">
              {ayudaFoto}
            </span>
            <MensajeError id={`${id}-foto-error`} texto={errorFoto ?? e.foto} />
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${id}-nombre`} className="text-14 font-semibold">
            Nombre completo
          </label>
          <input
            id={`${id}-nombre`}
            name="nombre"
            defaultValue={perfil.nombre}
            maxLength={120}
            autoComplete="name"
            aria-invalid={e.nombre ? true : undefined}
            aria-describedby={`${id}-nombre-ayuda${e.nombre ? ` ${id}-nombre-error` : ""}`}
            className={CLASE_CAMPO}
          />
          <span id={`${id}-nombre-ayuda`} className="text-12 text-ga-texto-3">
            Nombres y apellidos, como quieres que salgan en tu carné.
          </span>
          <MensajeError id={`${id}-nombre-error`} texto={e.nombre} />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${id}-telefono`} className="text-14 font-semibold">
            Celular <span className="font-medium text-ga-texto-3">(opcional)</span>
          </label>
          <input
            id={`${id}-telefono`}
            name="telefono"
            type="tel"
            inputMode="numeric"
            defaultValue={perfil.telefono ?? ""}
            maxLength={16}
            autoComplete="tel"
            aria-invalid={e.telefono ? true : undefined}
            aria-describedby={e.telefono ? `${id}-telefono-error` : undefined}
            className={CLASE_CAMPO}
          />
          <MensajeError id={`${id}-telefono-error`} texto={e.telefono} />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${id}-descripcion`} className="text-14 font-semibold">
            Sobre mí{" "}
            <span className="font-medium text-ga-texto-3">
              ({perfil.rol === "asesor" ? "se ve en «Quiénes somos», " : ""}opcional)
            </span>
          </label>
          <textarea
            id={`${id}-descripcion`}
            name="descripcion"
            rows={3}
            maxLength={MAX_DESCRIPCION_PUBLICA}
            value={descripcion}
            onChange={(ev) => setDescripcion(ev.target.value)}
            aria-invalid={e.descripcion ? true : undefined}
            aria-describedby={`${id}-descripcion-ayuda${e.descripcion ? ` ${id}-descripcion-error` : ""}`}
            className={CLASE_AREA}
          />
          <span id={`${id}-descripcion-ayuda`} className="text-12 text-ga-texto-3">
            {descripcion.length} / {MAX_DESCRIPCION_PUBLICA}
          </span>
          <MensajeError id={`${id}-descripcion-error`} texto={e.descripcion} />
        </div>

        {perfil.rol === "asesor" ? (
          <p className="m-0 rounded-14 bg-ga-fondo-suave px-3.5 py-3 text-13 leading-140 text-ga-texto-2">
            {perfil.enQuienesSomos
              ? "Apareces en «Embajadores» de la página Quiénes somos."
              : "Hoy no apareces en «Quiénes somos». Si quieres aparecer, pídeselo a un administrador."}
          </p>
        ) : null}

        <MensajeError id={`${id}-error`} texto={estado.error} />
        {estado.mensaje ? (
          <p role="status" className="m-0 text-14 font-semibold text-ga-verde">
            {estado.mensaje}
          </p>
        ) : null}
        <div className="flex sm:justify-end">
          <BotonEnviar textoCargando="Guardando…" className="w-full px-7 sm:w-auto">
            Guardar cambios
          </BotonEnviar>
        </div>
      </form>
    </section>
  );
}
