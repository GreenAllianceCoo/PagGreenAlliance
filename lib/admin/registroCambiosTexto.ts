/**
 * Texto en lenguaje claro de cada fila de public.admin_registro_cambios()
 * (función pura, sin acceso a la base): «Cambió el convenio AMB Móvil» con la
 * lista de campos «Sector: Salud → Bienestar».
 */
import { formatearCuandoEquipo } from "./historialEquipoTexto";
import { nombreMes } from "@/lib/pagosMes";
import type { TablaRegistro } from "@/lib/validaciones/registroCambios";

/** Fila tal como la devuelve la RPC. */
export type FilaRegistroCambio = {
  id: number | string;
  cuando: string;
  tabla: string;
  registro_id: string;
  etiqueta: string | null;
  operacion: string;
  actor_id: string | null;
  actor_nombre: string | null;
  actor_rol: string | null;
  antes: Record<string, unknown> | null;
  despues: Record<string, unknown> | null;
  total: number | string;
};

export type CampoCambiado = {
  campo: string;
  /** null = no aplica (alta o borrado). */
  antes: string | null;
  despues: string | null;
};

export type VistaRegistroCambio = {
  id: string;
  /** «2 oct 2026 10:15» (hora de Colombia). */
  cuando: string;
  cuandoISO: string;
  /** «Ana Pérez» o «Sistema» (cambio hecho por el servidor o una migración). */
  actorNombre: string;
  /** «Administrador», «Secretario», «Asesor», «Asociado» o «Automático». */
  actorRol: string;
  /** «Convenios», «Topes y tasas de crédito»… */
  seccion: string;
  /** «Cambió el convenio AMB Móvil». */
  descripcion: string;
  campos: CampoCambiado[];
};

/** Nombre de cada sección en el filtro y en la tarjeta. */
export const NOMBRE_SECCION: Record<TablaRegistro, string> = {
  convenios: "Convenios",
  convenio_cuentas: "Cuentas de convenio",
  grados_credito: "Topes y tasas de crédito",
  grados: "Grados",
  configuracion_plataforma: "Pausa de la plataforma",
  avisos_asociados: "Avisos a los asociados",
  configuracion_referidos: "Programa de referidos",
  codigos_referido: "Códigos de referido",
  pagos_mes: "Pagos del mes",
  metas_mensuales: "Metas del mes",
  exportaciones: "Descargas de listas",
};

/** «el convenio», «el tope»… para armar la frase. */
const ARTICULO_OBJETO: Record<TablaRegistro, string> = {
  convenios: "el convenio",
  convenio_cuentas: "la cuenta de acceso del convenio",
  grados_credito: "el tope de crédito",
  grados: "el grado",
  configuracion_plataforma: "la pausa de la plataforma",
  avisos_asociados: "el aviso",
  configuracion_referidos: "el programa de referidos",
  codigos_referido: "un código de referido",
  pagos_mes: "el pago de",
  metas_mensuales: "la meta de",
  exportaciones: "la lista",
};

/** Nombre legible de cada columna. Las que no están aquí no se muestran (ids internos). */
const NOMBRE_CAMPO: Partial<Record<TablaRegistro, Record<string, string>>> = {
  convenios: {
    nombre_empresa: "Nombre",
    nit: "NIT",
    nit_base: "NIT sin dígito",
    sector: "Sector",
    telefono_contacto: "Teléfono",
    descripcion: "Descripción",
    activo: "Activo",
    visible: "Visible para los asociados",
    emoji: "Emoji",
    especialidad: "Especialidad",
    servicios: "Servicios",
    sedes: "Sedes",
    logo_path: "Logo",
    video_url: "Video",
    pdf_url: "PDF",
    pdf_tamano: "Tamaño del PDF",
    eliminado_en: "Retirado",
  },
  convenio_cuentas: {
    correo_acceso: "Correo de acceso",
  },
  grados_credito: {
    capacidad_maxima: "Tope",
    cuota_mensual: "Cuota mensual",
    total_credito: "Total del crédito",
    plazo_meses: "Plazo",
    tasa_interes_mensual: "Tasa mensual",
  },
  grados: {
    nombre: "Nombre",
    policia: "Policía",
    ejercito: "Ejército",
    grupo_credito: "Grupo de crédito",
    orden: "Orden",
    seleccionable: "Se puede elegir",
  },
  configuracion_plataforma: {
    cuenta_pausada: "Ingreso pausado",
    mensaje_pausa: "Mensaje",
  },
  avisos_asociados: {
    titulo: "Título",
    mensaje: "Mensaje",
    activo: "Activo",
    desactivado_at: "Desactivado",
  },
  configuracion_referidos: {
    activo: "Programa activo",
    meta: "Referidos para el bono",
    monto: "Valor del bono",
  },
  codigos_referido: {
    codigo: "Código",
    codigo_anterior: "Código anterior",
  },
  pagos_mes: {
    monto_recibido: "Valor recibido",
    descuento_banco: "Descuento banco",
    descuento_cooperativa: "Descuento cooperativa",
    valor_asociado: "Para el asociado",
    fecha_entrega: "Fecha de entrega",
    nota: "Nota",
  },
  metas_mensuales: {
    meta_asociados: "Meta de asociados nuevos",
    meta_desembolsos: "Meta de desembolsos",
  },
};

/** Campos de dinero (pesos) y de porcentaje (fracción → «5,08 %»). */
const CAMPOS_PESOS = new Set([
  "capacidad_maxima", "cuota_mensual", "total_credito", "monto",
  "monto_recibido", "descuento_banco", "descuento_cooperativa", "valor_asociado",
  "meta_desembolsos",
]);
const CAMPOS_TASA = new Set(["tasa_interes_mensual"]);
const CAMPOS_FECHA_HORA = new Set(["eliminado_en", "desactivado_at"]);

const ROLES: Record<string, string> = {
  admin: "Administrador",
  secretario: "Secretario",
  asesor: "Asesor",
  asociado: "Asociado",
};

const PESOS = new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 });
const LARGO_MAXIMO = 160;

function recortar(texto: string): string {
  return texto.length > LARGO_MAXIMO ? `${texto.slice(0, LARGO_MAXIMO - 1)}…` : texto;
}

/** Valor de una columna en lenguaje claro: «Sí», «$ 1.300.000», «5,08 %», «Bogotá, Cali». */
export function formatearValor(campo: string, valor: unknown): string {
  if (valor === null || valor === undefined || valor === "") return "(vacío)";
  if (typeof valor === "boolean") return valor ? "Sí" : "No";
  if (Array.isArray(valor)) return valor.length ? recortar(valor.map((v) => formatearValor(campo, v)).join(", ")) : "(vacío)";
  if (CAMPOS_PESOS.has(campo) && Number.isFinite(Number(valor))) return PESOS.format(Number(valor)).replace(/ /g, " ");
  if (CAMPOS_TASA.has(campo) && Number.isFinite(Number(valor))) {
    const porcentaje = Math.round(Number(valor) * 10_000) / 100;
    return `${porcentaje.toLocaleString("es-CO", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} %`;
  }
  if (campo === "plazo_meses" && Number.isFinite(Number(valor))) return `${Number(valor)} meses`;
  if (CAMPOS_FECHA_HORA.has(campo) && typeof valor === "string") return formatearCuandoEquipo(valor) || valor;
  if (campo === "logo_path" || campo === "pdf_url" || campo === "video_url") return "(archivo cambiado)";
  if (typeof valor === "object") return recortar(JSON.stringify(valor));
  return recortar(String(valor));
}

function esTabla(tabla: string): tabla is TablaRegistro {
  return tabla in NOMBRE_SECCION;
}

/** Nombre de lo que cambió: «AMB Móvil», «PT al 50 %», «Aviso de diciembre». */
function objetivo(tabla: TablaRegistro, fila: Pick<FilaRegistroCambio, "registro_id" | "etiqueta">): string {
  if (tabla === "grados_credito") {
    const [grado, porcentaje] = fila.registro_id.split(" · ");
    return porcentaje ? `${grado} al ${porcentaje} %` : grado;
  }
  if (tabla === "configuracion_plataforma" || tabla === "configuracion_referidos") return "";
  if (tabla === "codigos_referido") return fila.etiqueta ? `(ahora ${fila.etiqueta})` : "";
  // Etiqueta = mes del pago («2026-12-01» → «diciembre de 2026»).
  if (tabla === "metas_mensuales") return fila.registro_id && /^\d{4}-\d{2}/.test(fila.registro_id) ? nombreMes(fila.registro_id).toLowerCase() : "";
  if (tabla === "pagos_mes") return fila.etiqueta && /^\d{4}-\d{2}/.test(fila.etiqueta) ? nombreMes(fila.etiqueta).toLowerCase() : "";
  return fila.etiqueta ?? "";
}

const NOMBRE_LISTA_DESCARGADA: Record<string, string> = {
  asociados: "asociados",
  creditos: "créditos",
  afiliaciones: "afiliaciones",
  referidos: "referidos",
  pagos: "pagos del mes",
};

/** «Descargó la lista de créditos en Excel (12 filas)». */
function describirDescarga(fila: Pick<FilaRegistroCambio, "registro_id" | "etiqueta" | "despues">): string {
  const lista = NOMBRE_LISTA_DESCARGADA[fila.registro_id] ?? fila.registro_id;
  const formato = fila.etiqueta === "csv" ? "CSV" : "Excel";
  const filas = Number((fila.despues as { filas?: unknown } | null)?.filas);
  const cuantas = Number.isFinite(filas) ? ` (${filas} ${filas === 1 ? "fila" : "filas"})` : "";
  return `Descargó la lista de ${lista} en ${formato}${cuantas}`;
}

/** «Cambió el convenio AMB Móvil», «Creó el aviso Cierre de fin de año», «Borró…». */
export function describirRegistro(
  fila: Pick<FilaRegistroCambio, "tabla" | "operacion" | "registro_id" | "etiqueta"> & { despues?: FilaRegistroCambio["despues"] },
): string {
  if (fila.tabla === "exportaciones") return describirDescarga({ ...fila, despues: fila.despues ?? null });
  if (!esTabla(fila.tabla)) return "Hizo un cambio";
  const verbo = fila.operacion === "insert" ? "Creó" : fila.operacion === "delete" ? "Borró" : "Cambió";
  const nombre = objetivo(fila.tabla, fila);
  return [verbo, ARTICULO_OBJETO[fila.tabla], nombre].filter(Boolean).join(" ");
}

/** Campos que cambiaron, con su nombre legible y el valor anterior y el nuevo. */
export function camposCambiados(fila: Pick<FilaRegistroCambio, "tabla" | "operacion" | "antes" | "despues">): CampoCambiado[] {
  if (fila.tabla === "exportaciones") {
    // Los filtros con que se descargó: «Estado: pendiente», «Búsqueda: ana».
    const filtros = ((fila.despues as { filtros?: Record<string, unknown> } | null)?.filtros ?? {}) as Record<string, unknown>;
    const nombres: Record<string, string> = { estado: "Estado", q: "Búsqueda", mes: "Mes" };
    return Object.entries(filtros)
      .filter(([k, v]) => k in nombres && typeof v === "string" && v)
      .map(([k, v]) => ({ campo: nombres[k], antes: null, despues: formatearValor(k, v) }));
  }
  if (!esTabla(fila.tabla)) return [];
  const nombres = NOMBRE_CAMPO[fila.tabla] ?? {};
  const antes = fila.antes ?? {};
  const despues = fila.despues ?? {};
  const claves = Object.keys(nombres).filter((k) => k in antes || k in despues);
  return claves
    .filter((k) => fila.operacion !== "insert" || (despues[k] !== null && despues[k] !== "" && !(Array.isArray(despues[k]) && (despues[k] as unknown[]).length === 0)))
    .map((k) => ({
      campo: nombres[k],
      antes: fila.operacion === "insert" ? null : formatearValor(k, antes[k]),
      despues: fila.operacion === "delete" ? null : formatearValor(k, despues[k]),
    }));
}

/** Fila de la RPC → lo que pinta /admin/registro. */
export function vistaRegistroCambio(fila: FilaRegistroCambio): VistaRegistroCambio {
  const sinPersona = !fila.actor_id || !fila.actor_nombre;
  return {
    id: String(fila.id),
    cuando: formatearCuandoEquipo(fila.cuando),
    cuandoISO: fila.cuando,
    actorNombre: sinPersona ? "Sistema" : fila.actor_nombre!,
    actorRol: sinPersona ? "Automático" : (ROLES[fila.actor_rol ?? ""] ?? "Persona retirada"),
    seccion: esTabla(fila.tabla) ? NOMBRE_SECCION[fila.tabla] : fila.tabla,
    descripcion: describirRegistro(fila),
    campos: camposCambiados(fila),
  };
}
