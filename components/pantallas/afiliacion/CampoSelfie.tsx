"use client";

import { useCallback, useEffect, useRef, useState, type ChangeEvent } from "react";
import { cx } from "@/components/ui/cx";
import { AvisoFotoDudosa, SelloCalidadFoto } from "@/components/ui/SelloCalidadFoto";
import { MENSAJE_SELFIE_DUDOSA, type ResultadoCalidadFoto } from "@/lib/afiliacion/calidadFoto";
import { comprimirFoto } from "@/lib/afiliacion/comprimirFoto";
import { analizarFoto } from "./analizarFoto";

type Fase = "inicio" | "camara" | "tomada" | "negada";

type CampoSelfieProps = {
  id: string;
  name: string;
  label: string;
  error?: string;
};

const OVALO =
  "h-24 w-20 rounded-[50%_50%_50%_50%/55%_55%_45%_45%] border-2 border-dashed border-white/55";

/** En celular la cámara y la revisión de la foto ocupan toda la pantalla (solo por debajo de `sm`). */
const CONSULTA_CELULAR = "(max-width: 639px)";

/**
 * Selfie en el momento (pieza 3j, spec-requerimientos-ricardo §2.10): abre la
 * cámara frontal dentro de la página con `getUserMedia` y «Tomar selfie»
 * captura la imagen (no se elige de la galería). Si el navegador no da
 * permiso, cae al `<input capture="user">` de siempre («Tomar o subir la foto»).
 * El archivo viaja en un <input type="file" name="foto_selfie"> oculto, igual
 * que las otras fotos, así el envío (subida directa a URLs firmadas) no cambia.
 * Las pistas de la cámara se detienen al capturar, al repetir y al desmontar.
 *
 * En celular (< 640 px) la cámara se abre a pantalla completa y, al tomar la
 * foto, se muestra entera a pantalla completa para revisarla antes de seguir
 * («Usar esta foto» / «Repetir selfie»). En escritorio queda en el recuadro.
 * El panel usa top/right/bottom/left (no `inset`) para Safari antiguos.
 */
export function CampoSelfie({ id, name, label, error }: CampoSelfieProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const flujoRef = useRef<MediaStream | null>(null);
  const [fase, setFase] = useState<Fase>("inicio");
  const [archivo, setArchivo] = useState<File | null>(null);
  const [previa, setPrevia] = useState<string | null>(null);
  const [calidad, setCalidad] = useState<ResultadoCalidadFoto | null>(null);
  const [abriendo, setAbriendo] = useState(false);
  const [flash, setFlash] = useState(false);
  // Tras capturar, en celular se revisa la foto a pantalla completa hasta «Usar esta foto».
  const [revisando, setRevisando] = useState(false);
  const [errorLocal, setErrorLocal] = useState<string | undefined>(undefined);

  const idError = `${id}-error`;
  const mensajeError = errorLocal ?? error;

  const detenerCamara = useCallback(() => {
    flujoRef.current?.getTracks().forEach((pista) => pista.stop());
    flujoRef.current = null;
  }, []);

  // Al desmontar: apagar la cámara (la luz del celular no debe quedar encendida).
  useEffect(() => detenerCamara, [detenerCamara]);

  useEffect(() => {
    return () => {
      if (previa) URL.revokeObjectURL(previa);
    };
  }, [previa]);

  const pantallaCompleta = fase === "camara" || (fase === "tomada" && revisando);

  // Mientras está a pantalla completa en celular: la página de atrás no se desplaza
  // y Escape cierra (apaga la cámara o acepta la foto ya tomada).
  useEffect(() => {
    if (!pantallaCompleta) return;
    const enCelular = typeof window.matchMedia === "function" && window.matchMedia(CONSULTA_CELULAR).matches;
    const desbordeAnterior = document.body.style.overflow;
    if (enCelular) document.body.style.overflow = "hidden";
    function alTeclear(evento: KeyboardEvent) {
      if (evento.key === "Escape") cerrarPantallaCompleta();
    }
    document.addEventListener("keydown", alTeclear);
    return () => {
      document.body.style.overflow = desbordeAnterior;
      document.removeEventListener("keydown", alTeclear);
    };
  });

  // Conecta el flujo al <video> cuando ya existe en el DOM.
  useEffect(() => {
    if (fase === "camara" && videoRef.current && flujoRef.current) {
      videoRef.current.srcObject = flujoRef.current;
      void videoRef.current.play().catch(() => undefined);
    }
  }, [fase]);

  // React 19 reinicia el <form> tras cada Server Action: se devuelve el archivo al input (ver CampoFoto).
  useEffect(() => {
    if (archivo && inputRef.current && inputRef.current.files?.length === 0) {
      const datos = new DataTransfer();
      datos.items.add(archivo);
      inputRef.current.files = datos.files;
    }
  });

  function guardar(final: File) {
    if (inputRef.current) {
      const datos = new DataTransfer();
      datos.items.add(final);
      inputRef.current.files = datos.files;
    }
    setArchivo(final);
    setPrevia((anterior) => {
      if (anterior) URL.revokeObjectURL(anterior);
      return URL.createObjectURL(final);
    });
    setCalidad(null);
    void analizarFoto(final, "selfie").then(setCalidad);
    setRevisando(true);
    setFase("tomada");
  }

  /** Sale de la pantalla completa: con la cámara abierta, la cierra sin tomar foto. */
  function cerrarPantallaCompleta() {
    if (fase === "camara") {
      detenerCamara();
      setFase(archivo ? "tomada" : "inicio");
    }
    setRevisando(false);
  }

  async function abrirCamara() {
    setErrorLocal(undefined);
    detenerCamara();
    setRevisando(false);
    setAbriendo(true);
    if (!navigator.mediaDevices?.getUserMedia) {
      setAbriendo(false);
      setFase("negada");
      return;
    }
    try {
      flujoRef.current = await navigator.mediaDevices.getUserMedia({
        // Sin tamaño, muchos celulares entregan 640×480 (selfie pixelada y «dudosa»).
        video: { facingMode: "user", width: { ideal: 1920 }, height: { ideal: 1080 } },
        audio: false,
      });
      setFase("camara");
    } catch {
      setFase("negada");
    } finally {
      setAbriendo(false);
    }
  }

  async function capturar() {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const lienzo = document.createElement("canvas");
    lienzo.width = video.videoWidth;
    lienzo.height = video.videoHeight;
    lienzo.getContext("2d")?.drawImage(video, 0, 0);
    setFlash(true);
    const blob = await new Promise<Blob | null>((resolver) => lienzo.toBlob(resolver, "image/jpeg", 0.9));
    detenerCamara();
    if (!blob) {
      setFase("negada");
      return;
    }
    guardar(new File([blob], "selfie.jpg", { type: "image/jpeg" }));
  }

  // Alternativa sin permiso de cámara: input nativo con capture="user".
  async function alElegir(evento: ChangeEvent<HTMLInputElement>) {
    const elegido = evento.target.files?.[0];
    if (!elegido) return;
    setErrorLocal(undefined);
    if (!["image/jpeg", "image/png", "image/webp"].includes(elegido.type)) {
      setErrorLocal("La foto debe ser JPG, PNG o WEBP.");
      evento.target.value = "";
      return;
    }
    const final = await comprimirFoto(elegido);
    if (final.size > 5 * 1024 * 1024) {
      setErrorLocal("La foto pesa demasiado (máximo 5 MB).");
      evento.target.value = "";
      return;
    }
    guardar(final);
  }

  const botonPrimario =
    "flex h-11.5 w-full items-center justify-center rounded-full bg-ga-verde text-14 font-semibold text-white transition-colors duration-250 hover:bg-ga-verde-oscuro focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ga-verde";

  const botonSecundario =
    "flex h-11.5 w-full items-center justify-center rounded-full border-1.5 border-ga-navy text-14 font-semibold text-ga-navy transition-colors duration-250 hover:bg-ga-fondo-suave focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ga-verde";

  return (
    <div
      role={pantallaCompleta ? "group" : undefined}
      aria-labelledby={pantallaCompleta ? `${id}-etiqueta` : undefined}
      className={cx(
        "flex flex-col gap-1.5",
        pantallaCompleta &&
          "max-sm:fixed max-sm:bottom-0 max-sm:left-0 max-sm:right-0 max-sm:top-0 max-sm:z-[70] max-sm:gap-3 max-sm:bg-ga-superficie max-sm:px-4 max-sm:pb-[calc(env(safe-area-inset-bottom,0px)+1rem)] max-sm:pt-[calc(env(safe-area-inset-top,0px)+0.75rem)]",
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <span id={`${id}-etiqueta`} className="text-15 font-semibold">
          {label}
        </span>
        {pantallaCompleta ? (
          <button
            type="button"
            onClick={cerrarPantallaCompleta}
            aria-label={fase === "camara" ? "Cerrar la cámara" : "Cerrar la vista de la foto"}
            className="flex h-10 w-10 items-center justify-center rounded-full text-20 text-ga-texto-3 hover:bg-ga-fondo-suave focus-visible:outline focus-visible:outline-2 focus-visible:outline-ga-verde sm:hidden"
          >
            <span aria-hidden="true">✕</span>
          </button>
        ) : null}
      </div>

      <div
        className={cx(
          "relative flex h-36 w-full items-center justify-center overflow-hidden rounded-14 sm:h-44",
          pantallaCompleta && "max-sm:h-auto max-sm:min-h-0 max-sm:flex-1 max-sm:rounded-20",
          fase === "tomada" && revisando && "max-sm:bg-ga-navy",
          fase === "tomada" ? "bg-ga-verde-claro" : "bg-ga-navy",
          fase === "negada" && "border-1.5 border-dashed border-ga-borde-input bg-ga-fondo-suave",
          mensajeError && "outline outline-2 outline-ga-error",
        )}
      >
        {fase === "camara" ? (
          <>
            <video
              ref={videoRef}
              playsInline
              muted
              aria-label="Vista de tu cámara frontal"
              className="motion-safe:animate-ga-aparecer h-full w-full -scale-x-100 object-cover"
            />
            <span className={cx("pointer-events-none absolute", OVALO, "max-sm:h-[52%] max-sm:w-[62%] max-sm:border-[3px]")} />
            <span className="absolute left-2 top-2 rounded-full bg-black/35 px-2 py-0.5 text-12 font-semibold text-white">
              Cámara frontal
            </span>
          </>
        ) : null}
        {fase === "inicio" ? <span className={OVALO} /> : null}
        {/* Estado «abriendo cámara» (pieza 3j): mientras el navegador pide el permiso. */}
        {abriendo ? (
          <span role="status" className="absolute inset-x-0 bottom-2 text-center text-13 font-semibold text-white motion-safe:animate-ga-aparecer">
            Abriendo cámara…
          </span>
        ) : null}
        {fase === "tomada" && previa ? (
          // Vista previa local (blob:), no un asset de next/image.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={previa}
            alt="Vista previa: tu selfie"
            className={cx(
              "motion-safe:animate-ga-aparecer h-full w-full object-cover",
              // Revisión en celular: la foto entera, sin recortar, para ver que quedó bien.
              revisando && "max-sm:object-contain",
            )}
          />
        ) : null}
        {fase === "negada" ? (
          <span className="flex flex-col items-center gap-1 px-3 text-center text-13 text-ga-texto-3">
            <span aria-hidden="true" className="text-20 text-ga-deshabilitado-texto">
              ⌀
            </span>
            No pudimos abrir tu cámara.
          </span>
        ) : null}
        {fase === "tomada" && calidad?.aceptable ? <SelloCalidadFoto /> : null}
        {flash ? (
          <span
            aria-hidden="true"
            onAnimationEnd={() => setFlash(false)}
            className="pointer-events-none absolute inset-0 bg-ga-superficie motion-safe:animate-ga-flash motion-reduce:hidden"
          />
        ) : null}
      </div>

      {fase === "inicio" || fase === "camara" ? (
        <button
          type="button"
          onClick={fase === "inicio" ? abrirCamara : capturar}
          disabled={abriendo}
          aria-busy={abriendo || undefined}
          className={cx(botonPrimario, "disabled:cursor-wait disabled:opacity-70")}
        >
          {abriendo ? "Abriendo cámara…" : "Tomar selfie"}
        </button>
      ) : null}
      {fase === "tomada" ? (
        <>
          {calidad && !calidad.aceptable ? (
            <AvisoFotoDudosa
              mensaje={MENSAJE_SELFIE_DUDOSA}
              alRepetir={abrirCamara}
              textoRepetir="Tomar la selfie de nuevo"
            />
          ) : null}
          {revisando ? (
            <button type="button" onClick={() => setRevisando(false)} className={cx(botonPrimario, "sm:hidden")}>
              Usar esta foto
            </button>
          ) : null}
          <button type="button" onClick={abrirCamara} className={botonSecundario}>
            Repetir selfie
          </button>
        </>
      ) : null}
      {fase === "negada" ? (
        <button type="button" onClick={() => inputRef.current?.click()} className={botonPrimario}>
          Tomar o subir la foto
        </button>
      ) : null}

      {/* El archivo viaja aquí (mismo nombre de campo de siempre). Solo se abre desde «Tomar o subir la foto». */}
      <input
        ref={inputRef}
        id={id}
        name={name}
        type="file"
        accept="image/*"
        capture="user"
        tabIndex={-1}
        aria-labelledby={`${id}-etiqueta`}
        aria-invalid={mensajeError ? true : undefined}
        aria-describedby={mensajeError ? idError : undefined}
        onChange={alElegir}
        className="sr-only"
      />
      {mensajeError ? (
        <span id={idError} role="alert" className="text-13 font-semibold text-ga-error">
          {mensajeError}
        </span>
      ) : null}
    </div>
  );
}
