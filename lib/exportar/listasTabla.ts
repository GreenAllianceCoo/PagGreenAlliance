/**
 * Filas de cada lista del admin → tabla para exportar (funciones puras).
 * Los datos los cargan los mismos loaders de cada página (lib/exportar/listas.ts),
 * así la descarga trae exactamente lo que se ve con los mismos filtros.
 */
import type { FilaAsociadoAdmin } from "@/lib/admin/asociados";
import { NOMBRE_ESTADO_BONO, type FilaReferente } from "@/lib/admin/referidos";
import { fechaBogotaDeInstante } from "@/lib/fechas";
import { nombreInstitucion } from "@/lib/validaciones/instituciones";
import type { Celda, TablaExportar } from "./tabla";

export const LISTAS_EXPORTAR = ["asociados", "creditos", "afiliaciones", "referidos"] as const;
export type ListaExportar = (typeof LISTAS_EXPORTAR)[number];

export const NOMBRE_LISTA: Record<ListaExportar, string> = {
  asociados: "Asociados",
  creditos: "Créditos",
  afiliaciones: "Afiliaciones",
  referidos: "Referidos",
};

/** Instante o fecha → «2026-12-04» (día de Colombia). */
export function fechaCelda(valor: string | null | undefined): Celda {
  if (!valor) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(valor)) return valor;
  const d = new Date(valor);
  return Number.isNaN(d.getTime()) ? null : fechaBogotaDeInstante(valor);
}

function capitalizar(texto: string | null | undefined): string | null {
  if (!texto) return null;
  return texto.charAt(0).toUpperCase() + texto.slice(1).replace(/_/g, " ");
}

function numero(valor: unknown): number | null {
  if (valor === null || valor === undefined || valor === "") return null;
  const n = Number(valor);
  return Number.isFinite(n) ? n : null;
}

export function tablaAsociados(filas: FilaAsociadoAdmin[]): TablaExportar {
  return {
    hoja: "Asociados",
    columnas: [
      { titulo: "Nombre", tipo: "texto" },
      { titulo: "Cédula", tipo: "texto" },
      { titulo: "Institución", tipo: "texto" },
      { titulo: "Grado", tipo: "texto" },
      { titulo: "Activo", tipo: "texto" },
      { titulo: "Proceso ejecutivo", tipo: "texto" },
      { titulo: "Inicio del embargo", tipo: "fecha" },
      { titulo: "Asesor", tipo: "texto" },
    ],
    filas: filas.map((f) => [
      f.nombre,
      f.cedula,
      f.institucion,
      f.grado,
      f.activo ? "Sí" : "No",
      f.estadoProcesoTexto,
      fechaCelda(f.fechaInicioEmbargo),
      f.asesorNombre ?? "Sin asesor",
    ]),
  };
}

/** Fila de crédito ya cargada (misma consulta de /admin/creditos + tasa y total de sus RPC de admin). */
export type FilaCreditoExportar = {
  nombre: string | null;
  cedula: string | null;
  telefono: string | null;
  grado: string | null;
  estado: string;
  tipo_credito: string | null;
  convenio: string | null;
  monto_solicitado: number | string | null;
  porcentaje_credito: number | string | null;
  plazo_meses: number | string | null;
  tasa_interes_mensual: number | null;
  total_a_pagar: number | null;
  fecha_solicitud: string | null;
  fecha_respuesta: string | null;
  fecha_desembolso: string | null;
  motivo_rechazo: string | null;
};

export function tablaCreditos(filas: FilaCreditoExportar[]): TablaExportar {
  return {
    hoja: "Créditos",
    columnas: [
      { titulo: "Asociado", tipo: "texto" },
      { titulo: "Cédula", tipo: "texto" },
      { titulo: "Celular", tipo: "texto" },
      { titulo: "Grado", tipo: "texto" },
      { titulo: "Estado", tipo: "texto" },
      { titulo: "Tipo", tipo: "texto" },
      { titulo: "Convenio", tipo: "texto" },
      { titulo: "Monto", tipo: "pesos" },
      { titulo: "Porcentaje", tipo: "numero" },
      { titulo: "Plazo (meses)", tipo: "numero" },
      { titulo: "Tasa mensual", tipo: "porcentaje" },
      { titulo: "Total a pagar", tipo: "pesos" },
      { titulo: "Fecha de solicitud", tipo: "fecha" },
      { titulo: "Fecha de respuesta", tipo: "fecha" },
      { titulo: "Fecha de desembolso", tipo: "fecha" },
      { titulo: "Motivo de rechazo", tipo: "texto" },
    ],
    filas: filas.map((f) => [
      f.nombre,
      f.cedula,
      f.telefono,
      f.grado,
      capitalizar(f.estado),
      f.tipo_credito === "convenio" ? "Convenio" : f.tipo_credito ? "Cooperativa" : null,
      f.convenio,
      numero(f.monto_solicitado),
      numero(f.porcentaje_credito),
      numero(f.plazo_meses),
      f.tasa_interes_mensual,
      f.total_a_pagar,
      fechaCelda(f.fecha_solicitud),
      fechaCelda(f.fecha_respuesta),
      fechaCelda(f.fecha_desembolso ? String(f.fecha_desembolso).slice(0, 10) : null),
      f.motivo_rechazo,
    ]),
  };
}

export type FilaAfiliacionExportar = {
  nombre: string;
  cedula: string;
  grado: string | null;
  institucion: string | null;
  estado: string;
  created_at: string;
};

export function tablaAfiliaciones(filas: FilaAfiliacionExportar[]): TablaExportar {
  return {
    hoja: "Afiliaciones",
    columnas: [
      { titulo: "Nombre", tipo: "texto" },
      { titulo: "Cédula", tipo: "texto" },
      { titulo: "Institución", tipo: "texto" },
      { titulo: "Grado", tipo: "texto" },
      { titulo: "Estado", tipo: "texto" },
      { titulo: "Fecha de solicitud", tipo: "fecha" },
    ],
    filas: filas.map((f) => [
      f.nombre,
      f.cedula,
      nombreInstitucion(f.institucion) ?? f.institucion,
      f.grado,
      capitalizar(f.estado),
      fechaCelda(f.created_at),
    ]),
  };
}

export function tablaReferidos(filas: FilaReferente[]): TablaExportar {
  return {
    hoja: "Referidos",
    columnas: [
      { titulo: "Nombre", tipo: "texto" },
      { titulo: "Cédula", tipo: "texto" },
      { titulo: "Código", tipo: "texto" },
      { titulo: "Referidos válidos", tipo: "numero" },
      { titulo: "En proceso", tipo: "numero" },
      { titulo: "Estado del bono", tipo: "texto" },
      { titulo: "Valor del bono", tipo: "pesos" },
      { titulo: "Forma de pago", tipo: "texto" },
      { titulo: "Nota", tipo: "texto" },
      { titulo: "Bono alcanzado", tipo: "fecha" },
      { titulo: "Bono pagado", tipo: "fecha" },
    ],
    filas: filas.map((f) => [
      f.nombre,
      f.cedula,
      f.codigo,
      f.validos,
      f.enProceso,
      f.bonoEstado ? NOMBRE_ESTADO_BONO[f.bonoEstado] : "Sin bono",
      numero(f.bonoMonto),
      f.formaPago,
      f.nota,
      fechaCelda(f.alcanzadoAt),
      fechaCelda(f.pagadoAt),
    ]),
  };
}

/** «asociados-pendientes-2026-12-04.xlsx» */
export function nombreArchivo(lista: ListaExportar, detalle: string | null, hoy: string, formato: "xlsx" | "csv"): string {
  const partes = [lista, detalle, hoy].filter(Boolean).join("-");
  return `${partes.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-zA-Z0-9-]+/g, "-").toLowerCase()}.${formato}`;
}
