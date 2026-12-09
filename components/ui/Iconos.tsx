/**
 * Íconos SVG del diseño (trazo, 24×24). Todos son decorativos (aria-hidden).
 * El color se hereda con `currentColor`: se controla con clases `text-*`.
 */
import type { SVGProps } from "react";

type IconoProps = SVGProps<SVGSVGElement> & { tamano?: number; grosor?: number };

function Base({ tamano = 24, grosor = 2, children, ...props }: IconoProps) {
  return (
    <svg
      width={tamano}
      height={tamano}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={grosor}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      {children}
    </svg>
  );
}

export function IconoCheck({ trazo, ...props }: IconoProps & { trazo?: boolean }) {
  return (
    <Base {...props}>
      {/* `trazo`: el check se dibuja con stroke-dashoffset al entrar la pantalla
          (pieza 3c, comprobante de «Solicitud enviada»). 32 alcanza de sobra el
          largo real del trazo (≈20 en el sistema de coordenadas del viewBox). */}
      <path
        d="M5 12l4 4 10-10"
        className={trazo ? "motion-safe:animate-ga-trazo" : undefined}
        style={trazo ? { strokeDasharray: 32, strokeDashoffset: 0 } : undefined}
      />
    </Base>
  );
}

export function IconoVolver(props: IconoProps) {
  return (
    <Base {...props}>
      <path d="M15 6l-6 6 6 6" />
    </Base>
  );
}

export function IconoAbajo(props: IconoProps) {
  return (
    <Base {...props}>
      <path d="M6 9l6 6 6-6" />
    </Base>
  );
}

export function IconoUbicacion(props: IconoProps) {
  return (
    <Base {...props}>
      <path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z" />
      <circle cx="12" cy="9.5" r="2.5" />
    </Base>
  );
}

export function IconoInfo(props: IconoProps) {
  return (
    <Base {...props}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5" />
      <path d="M12 8h.01" />
    </Base>
  );
}

export function IconoMas(props: IconoProps) {
  return (
    <Base {...props}>
      <path d="M12 5v14" />
      <path d="M5 12h14" />
    </Base>
  );
}

export function IconoConvenios(props: IconoProps) {
  return (
    <Base {...props}>
      <rect x="4" y="4" width="16" height="16" rx="3" />
      <path d="M9 12h6" />
      <path d="M12 9v6" />
    </Base>
  );
}

/** Hoja con renglones: estado vacío de «Tu solicitud» en /cuenta (pieza 3d). */
export function IconoDocumento(props: IconoProps) {
  return (
    <Base {...props}>
      <path d="M5 3h9l5 5v13H5z" />
      <path d="M14 3v5h5" />
      <path d="M9 13h6" />
      <path d="M9 17h4" />
    </Base>
  );
}

/**
 * Glifo oficial de WhatsApp (relleno, sin trazo, SVG en línea): pieza 3e/3i,
 * botón «Escribir por WhatsApp» (D-08). El verde de marca (#25D366) va SOLO
 * en el ícono, nunca en el fondo del botón (decisión de 3i, para no competir
 * con «Aprobar»/«Rechazar»); en el estado deshabilitado se apaga a gris.
 */
export function IconoWhatsapp({ tamano = 17, apagado = false }: { tamano?: number; apagado?: boolean }) {
  return (
    <svg width={tamano} height={tamano} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <path
        fill={apagado ? "#9FB1BD" : "#25D366"}
        d="M16.004 3C9.377 3 4 8.373 4 15c0 2.339.646 4.523 1.77 6.393L4 29l7.84-1.735A11.94 11.94 0 0 0 16.004 27C22.63 27 28 21.627 28 15S22.63 3 16.004 3zm0 21.818a9.77 9.77 0 0 1-4.98-1.36l-.357-.213-4.653 1.03 1.004-4.53-.232-.37A9.76 9.76 0 0 1 6.18 15c0-5.418 4.407-9.818 9.824-9.818 5.416 0 9.822 4.4 9.822 9.818 0 5.418-4.406 9.818-9.822 9.818zm5.4-7.35c-.297-.15-1.756-.867-2.028-.966-.272-.099-.47-.148-.669.15-.198.297-.767.965-.94 1.164-.173.198-.347.223-.644.074-.297-.148-1.254-.462-2.389-1.474-.883-.787-1.48-1.76-1.653-2.058-.173-.297-.018-.458.13-.606.134-.134.297-.347.446-.52.148-.174.198-.298.297-.496.099-.198.05-.372-.025-.52-.074-.149-.669-1.612-.916-2.208-.242-.581-.487-.502-.669-.512l-.57-.01c-.198 0-.52.074-.792.372-.272.297-1.04 1.017-1.04 2.48 0 1.463 1.065 2.877 1.213 3.075.148.198 2.098 3.203 5.084 4.49.71.306 1.264.489 1.696.626.712.226 1.36.194 1.872.118.571-.085 1.756-.718 2.004-1.412.248-.694.248-1.288.174-1.412-.074-.124-.272-.198-.57-.347z"
      />
    </svg>
  );
}

export function IconoSalir(props: IconoProps) {
  return (
    <Base {...props}>
      <path d="M15 4h4v16h-4" />
      <path d="M10 8l-4 4 4 4" />
      <path d="M6 12h10" />
    </Base>
  );
}

/** Candado (línea de confianza del ingreso). */
export function IconoCandado(props: IconoProps) {
  return (
    <Base {...props}>
      <rect x="5" y="11" width="14" height="10" rx="2" />
      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </Base>
  );
}

/** Ojo: vistas de una publicación. */
export function IconoOjo(props: IconoProps) {
  return (
    <Base {...props}>
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
    </Base>
  );
}

/** Fachada: «Mi empresa» en el panel del convenio. */
export function IconoTienda(props: IconoProps) {
  return (
    <Base {...props}>
      <path d="M4 10v10h16V10" />
      <path d="M3 10l2-6h14l2 6" />
      <path d="M3 10a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0" />
      <path d="M10 20v-5h4v5" />
    </Base>
  );
}

/** Casa: inicio de un panel. */
export function IconoInicio(props: IconoProps) {
  return (
    <Base {...props}>
      <path d="M4 11l8-7 8 7" />
      <path d="M6 10v10h12V10" />
    </Base>
  );
}

/** Megáfono: promociones. */
export function IconoMegafono(props: IconoProps) {
  return (
    <Base {...props}>
      <path d="M4 10v4h3l7 4V6L7 10H4z" />
      <path d="M18 9a4 4 0 0 1 0 6" />
    </Base>
  );
}

/** Libro abierto: catálogos. */
export function IconoLibro(props: IconoProps) {
  return (
    <Base {...props}>
      <path d="M12 6c-2-1.5-5-2-8-1.5v14c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5v-14c-3-.5-6 0-8 1.5z" />
      <path d="M12 6v14" />
    </Base>
  );
}

/** Persona con «+»: afiliaciones. */
export function IconoPersonaMas(props: IconoProps) {
  return (
    <Base {...props}>
      <circle cx="10" cy="8" r="4" />
      <path d="M3 20a7 7 0 0 1 14 0" />
      <path d="M19 8v6M16 11h6" />
    </Base>
  );
}

/** Billetera: créditos. */
export function IconoBilletera(props: IconoProps) {
  return (
    <Base {...props}>
      <rect x="3" y="6" width="18" height="13" rx="3" />
      <path d="M3 10h18" />
      <path d="M16 15h2" />
    </Base>
  );
}

/** Dos personas: asociados. */
export function IconoPersonas(props: IconoProps) {
  return (
    <Base {...props}>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 20a6.5 6.5 0 0 1 13 0" />
      <path d="M16 4.5a3.5 3.5 0 0 1 0 7" />
      <path d="M18 14a6.5 6.5 0 0 1 3.5 6" />
    </Base>
  );
}

/** Regalo: sorteo. */
export function IconoRegalo(props: IconoProps) {
  return (
    <Base {...props}>
      <rect x="3" y="8" width="18" height="4" rx="1" />
      <path d="M5 12v8h14v-8" />
      <path d="M12 8v12" />
      <path d="M12 8c-2-4-6-4-6-1.5S9 8 12 8c3 0 6-.5 6-1.5S14 4 12 8z" />
    </Base>
  );
}

/** Reloj: historial. */
export function IconoReloj(props: IconoProps) {
  return (
    <Base {...props}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </Base>
  );
}

/** Lápiz: editar. */
export function IconoLapiz(props: IconoProps) {
  return (
    <Base {...props}>
      <path d="M4 20l1-4L16 5l3 3L8 19l-4 1z" />
      <path d="M14 7l3 3" />
    </Base>
  );
}

/* Íconos del menú del admin (dic-2026): uno por pestaña, según lo que hace cada una. */

/** Panel con barras: tablero de cifras (Resumen del admin). */
export function IconoTablero(props: IconoProps) {
  return (
    <Base {...props}>
      <rect x="3" y="3" width="18" height="18" rx="4" />
      <path d="M8 16v-3" />
      <path d="M12 16V8" />
      <path d="M16 16v-5" />
    </Base>
  );
}

/** Hoja con «+»: solicitudes de afiliación. */
export function IconoSolicitud(props: IconoProps) {
  return (
    <Base {...props}>
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
      <path d="M14 3v5h5" />
      <path d="M12 11v6" />
      <path d="M9 14h6" />
    </Base>
  );
}

/** Billete: créditos. */
export function IconoBillete(props: IconoProps) {
  return (
    <Base {...props}>
      <rect x="2.5" y="6" width="19" height="12" rx="2.5" />
      <circle cx="12" cy="12" r="2.5" />
      <path d="M6 12h.01" />
      <path d="M18 12h.01" />
    </Base>
  );
}

/** Carné con foto: directorio de asociados. */
export function IconoCarne(props: IconoProps) {
  return (
    <Base {...props}>
      <rect x="2.5" y="5" width="19" height="14" rx="2.5" />
      <circle cx="8.5" cy="10.5" r="2" />
      <path d="M5.5 15.5a3 3 0 0 1 6 0" />
      <path d="M14.5 10h4" />
      <path d="M14.5 14h3" />
    </Base>
  );
}

/** Persona con diadema de atención: asesores. */
export function IconoAsesor(props: IconoProps) {
  return (
    <Base {...props}>
      <circle cx="12" cy="10" r="3" />
      <path d="M5.5 10.5a6.5 6.5 0 0 1 13 0" />
      <path d="M5.5 10.5v2" />
      <path d="M18.5 10.5v2a2.5 2.5 0 0 1-2.5 2.5h-1.5" />
      <path d="M6.5 21a5.5 5.5 0 0 1 11 0" />
    </Base>
  );
}

/** Campana con punto de pendiente: alertas. */
export function IconoAviso(props: IconoProps) {
  return (
    <Base {...props}>
      <path d="M18 11.5V16l2 2H4l2-2v-5a6 6 0 0 1 8.4-5.5" />
      <path d="M10 21h4" />
      <circle cx="18.5" cy="5.5" r="2.5" />
    </Base>
  );
}

/** Local con toldo: empresas en convenio. */
export function IconoLocal(props: IconoProps) {
  return (
    <Base {...props}>
      <path d="M4 11v9h16v-9" />
      <path d="M3 8l2-4h14l2 4" />
      <path d="M3 8a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0" />
      <path d="M10 20v-5h4v5" />
    </Base>
  );
}

/** Boleta de rifa troquelada: sorteo. */
export function IconoBoleta(props: IconoProps) {
  return (
    <Base {...props}>
      <path d="M3 7h18v3a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4z" />
      <path d="M15 7v2" />
      <path d="M15 11v2" />
      <path d="M15 15v2" />
    </Base>
  );
}

/** Persona que invita a otra: referidos. */
export function IconoInvitar(props: IconoProps) {
  return (
    <Base {...props}>
      <circle cx="8" cy="8" r="3.5" />
      <path d="M2 20a6 6 0 0 1 10.5-4" />
      <path d="M15 13.5h6.5" />
      <path d="M18.5 10.5l3 3-3 3" />
    </Base>
  );
}

/** Interruptor: abrir o pausar la plataforma. */
export function IconoInterruptor(props: IconoProps) {
  return (
    <Base {...props}>
      <rect x="2" y="7" width="20" height="10" rx="5" />
      <circle cx="16" cy="12" r="2.5" />
    </Base>
  );
}

/** Reloj con flecha hacia atrás: historial. */
export function IconoHistorial(props: IconoProps) {
  return (
    <Base {...props}>
      <path d="M3.5 12a8.5 8.5 0 1 0 2.5-6" />
      <path d="M3 4v4h4" />
      <path d="M12 8v4l3 2" />
    </Base>
  );
}

/** Hoja con lápiz: cambios en los datos de un asociado. */
export function IconoHojaEditada(props: IconoProps) {
  return (
    <Base {...props}>
      <path d="M12 21H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7l5 5v3" />
      <path d="M14 3v5h5" />
      <path d="M19.5 14.5l1.5 1.5-5 5h-1.5V19.5z" />
    </Base>
  );
}

/** Pantalla con «play»: demostración. */
export function IconoPantallaPlay(props: IconoProps) {
  return (
    <Base {...props}>
      <rect x="3" y="4" width="18" height="12" rx="2" />
      <path d="M8 20h8" />
      <path d="M12 16v4" />
      <path d="M10.5 7.8l3.6 2.2-3.6 2.2z" />
    </Base>
  );
}

/** Edificio con columnas: institución (Policía, Ejército). */
export function IconoInstitucion(props: IconoProps) {
  return (
    <Base {...props}>
      <path d="M3 9l9-5 9 5" />
      <path d="M4 20h16" />
      <path d="M6 10v7M10 10v7M14 10v7M18 10v7" />
    </Base>
  );
}

/** Sol del botón de tema (se ve en modo oscuro: «pasar a claro»). */
export function IconoSol(props: IconoProps) {
  return (
    <Base {...props}>
      <circle cx="12" cy="12" r="4.2" />
      <path d="M12 2.5v2.2M12 19.3v2.2M4.6 4.6l1.6 1.6M17.8 17.8l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.6 19.4l1.6-1.6M17.8 6.2l1.6-1.6" />
    </Base>
  );
}

/** Luna del botón de tema (se ve en modo claro: «pasar a oscuro»). */
export function IconoLuna(props: IconoProps) {
  return (
    <Base {...props}>
      <path d="M20.2 14.6A8.3 8.3 0 0 1 9.4 3.8a8.3 8.3 0 1 0 10.8 10.8Z" />
    </Base>
  );
}

/** Persona dentro de un círculo: «Mi perfil». */
export function IconoPerfil(props: IconoProps) {
  return (
    <Base {...props}>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="10" r="3" />
      <path d="M6.8 18.2a6 6 0 0 1 10.4 0" />
    </Base>
  );
}

export function IconoBuscar(props: IconoProps) {
  return (
    <Base {...props}>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </Base>
  );
}
