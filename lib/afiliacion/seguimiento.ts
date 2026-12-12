// P3 · Código de seguimiento de la solicitud de afiliación (migración 20261212100000).
// Sin `server-only`: lógica pura que se prueba sin Supabase.
import type { EstadoPaso } from "@/components/ui/PasosSolicitud";
import { esFechaISO, fechaBogotaDeInstante, formatearFechaLarga } from "@/lib/fechas";

/** Sin 0/O, 1/I/L ni U: se dictan por teléfono sin confusión. 30 símbolos. */
const ALFABETO = "23456789ABCDEFGHJKMNPQRSTVWXYZ";
const LARGO = 8;

/** «GA-7KQ2-M9XD»: 30^8 ≈ 6,5 × 10^11 combinaciones; siempre se pide junto con la cédula. */
export function generarCodigoSeguimiento(aleatorio: (n: number) => Uint8Array = bytesAleatorios): string {
  const bytes = aleatorio(LARGO * 2);
  let codigo = "";
  // Rechazo de bytes ≥ 240 (múltiplo de 30) para que cada símbolo salga con la misma probabilidad.
  for (let i = 0; i < bytes.length && codigo.length < LARGO; i++) {
    if (bytes[i] < 240) codigo += ALFABETO[bytes[i] % ALFABETO.length];
  }
  while (codigo.length < LARGO) codigo += ALFABETO[bytesAleatorios(1)[0] % ALFABETO.length];
  return `GA-${codigo.slice(0, 4)}-${codigo.slice(4)}`;
}

function bytesAleatorios(n: number): Uint8Array {
  const b = new Uint8Array(n);
  crypto.getRandomValues(b);
  return b;
}

/**
 * Lo que escribió la persona → «GA-XXXX-XXXX», o null si no tiene la forma.
 * Acepta minúsculas, espacios, sin guiones y con o sin «GA».
 */
export function normalizarCodigoSeguimiento(texto: string): string | null {
  let limpio = texto.toUpperCase().replace(/[\s\-_.]/g, "");
  if (limpio.startsWith("GA") && limpio.length === LARGO + 2) limpio = limpio.slice(2);
  if (limpio.length !== LARGO) return null;
  for (const c of limpio) if (!ALFABETO.includes(c)) return null;
  return `GA-${limpio.slice(0, 4)}-${limpio.slice(4)}`;
}

export type EstadoSolicitudAfiliacion = "pendiente" | "contactado" | "aprobada" | "rechazada";

export type VistaSeguimiento = {
  titulo: string;
  texto: string;
  tono: "en_curso" | "bien" | "mal";
  pasos: { etiqueta: string; estado: EstadoPaso; fecha?: string }[];
};

function fechaDe(instante: string | null | undefined): string | undefined {
  if (!instante) return undefined;
  const fecha = fechaBogotaDeInstante(instante);
  return esFechaISO(fecha) ? formatearFechaLarga(fecha) : undefined;
}

/**
 * Lo que ve la persona según el estado. Solo información gruesa: nunca el
 * motivo de un rechazo, quién la revisó ni datos de la solicitud.
 */
export function vistaSeguimiento(
  estado: EstadoSolicitudAfiliacion,
  recibida: string,
  revisada: string | null,
): VistaSeguimiento {
  const fRecibida = fechaDe(recibida);
  const fRevisada = fechaDe(revisada);
  const recibidaPaso = { etiqueta: "Recibida", estado: "hecho" as EstadoPaso, fecha: fRecibida };
  switch (estado) {
    case "pendiente":
      return {
        titulo: "Tu solicitud está en revisión",
        texto: "La recibimos y el equipo la está revisando. Te escribiremos por WhatsApp o correo.",
        tono: "en_curso",
        pasos: [
          recibidaPaso,
          { etiqueta: "En revisión", estado: "actual" },
          { etiqueta: "Respuesta", estado: "pendiente" },
        ],
      };
    case "contactado":
      return {
        titulo: "Ya te estamos contactando",
        texto: "Revisamos tu solicitud y un asesor se comunicó o se comunicará contigo para terminar la afiliación.",
        tono: "en_curso",
        pasos: [
          recibidaPaso,
          { etiqueta: "En contacto", estado: "actual", fecha: fRevisada },
          { etiqueta: "Respuesta", estado: "pendiente" },
        ],
      };
    case "aprobada":
      return {
        titulo: "¡Tu afiliación fue aprobada!",
        texto: "Ya eres parte de la cooperativa. Ingresa con tu cédula para ver tu cuenta y tu carné.",
        tono: "bien",
        pasos: [
          recibidaPaso,
          { etiqueta: "Revisada", estado: "hecho" },
          { etiqueta: "Aprobada", estado: "hecho", fecha: fRevisada },
        ],
      };
    case "rechazada":
      return {
        titulo: "Tu solicitud no fue aprobada",
        texto: "Por ahora no pudimos aprobarla. Si tienes dudas, escríbenos por WhatsApp y te explicamos.",
        tono: "mal",
        pasos: [
          recibidaPaso,
          { etiqueta: "Revisada", estado: "hecho" },
          { etiqueta: "No aprobada", estado: "hecho", fecha: fRevisada },
        ],
      };
  }
}

export function esEstadoSolicitudAfiliacion(v: unknown): v is EstadoSolicitudAfiliacion {
  return v === "pendiente" || v === "contactado" || v === "aprobada" || v === "rechazada";
}
