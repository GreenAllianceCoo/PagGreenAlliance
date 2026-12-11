import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { normalizarCelularColombiano, primerNombre } from "@/lib/admin/whatsapp";
import { formatearPesos } from "@/lib/cuenta";
import { diasEntre, formatearFechaCorta, hoyBogota, type FechaISO } from "@/lib/fechas";
import { nombreMes } from "@/lib/pagosMes";
import { registrar } from "@/lib/servidor/registro";
import {
  TIPOS_ALERTA_AUTOMATICA,
  esTipoAtendible,
  type TipoAlertaAutomatica,
} from "@/lib/alertasAutomaticasTipos";

/**
 * Alertas que el sistema calcula solo (migración 20261212000000,
 * admin_alertas_automaticas()): afiliaciones y créditos pendientes, asociados
 * sin pago del mes desde el día 18, pagos por entregar, fin del conteo de 36
 * meses y cumpleaños. Con la sesión del admin (la RPC exige admin).
 */

export type FilaAlertaAutomatica = {
  clave: string;
  tipo: TipoAlertaAutomatica;
  nombre: string;
  /** Lo que se muestra debajo del nombre. */
  detalle: string;
  /** Página donde se resuelve. */
  enlace: { href: string; texto: string };
  whatsappUrl: string | null;
  /** «Marcar atendida» (las de afiliación y crédito se quitan solas al revisarlas). */
  atendible: boolean;
  /** Pago vencido, conteo a 15 días o menos, cumpleaños hoy… */
  urgente: boolean;
};

export type GrupoAlertasAutomaticas = { tipo: TipoAlertaAutomatica; filas: FilaAlertaAutomatica[] };

type FilaCruda = {
  tipo: string;
  clave: string;
  asociado_id: string | null;
  referencia_id: string | null;
  nombre: string | null;
  telefono: string | null;
  fecha: string;
  monto: number | string | null;
};

/** La función aún no existe en la base (migración sin aplicar). */
function esSinMigracion(codigo: string | undefined) {
  return codigo === "42883" || codigo === "PGRST202";
}

function whatsapp(celular: string | null, mensaje?: string) {
  const numero = normalizarCelularColombiano(celular);
  if (!numero) return null;
  return mensaje ? `https://wa.me/${numero}?text=${encodeURIComponent(mensaje)}` : `https://wa.me/${numero}`;
}

function textoDias(dias: number) {
  return dias === 1 ? "1 día" : `${dias} días`;
}

function aFila(f: FilaCruda, hoy: FechaISO): FilaAlertaAutomatica | null {
  if (!(TIPOS_ALERTA_AUTOMATICA as readonly string[]).includes(f.tipo)) return null;
  const tipo = f.tipo as TipoAlertaAutomatica;
  const nombre = f.nombre?.trim() || "Asociado";
  const fichaAsociado = f.asociado_id
    ? { href: `/admin/asociados/${f.asociado_id}`, texto: "Ver asociado" }
    : { href: "/admin/asociados", texto: "Ver asociados" };
  const base = { clave: f.clave, tipo, nombre, atendible: esTipoAtendible(tipo) };

  switch (tipo) {
    case "afiliacion_pendiente": {
      const dias = Math.max(diasEntre(f.fecha, hoy), 0);
      return {
        ...base,
        detalle: `Envió su solicitud el ${formatearFechaCorta(f.fecha)} · lleva ${textoDias(dias)} sin revisar`,
        enlace: { href: f.referencia_id ? `/admin/afiliaciones/${f.referencia_id}` : "/admin/afiliaciones", texto: "Revisar" },
        whatsappUrl: whatsapp(f.telefono),
        urgente: dias >= 5,
      };
    }
    case "credito_pendiente": {
      const dias = Math.max(diasEntre(f.fecha, hoy), 0);
      const monto = f.monto != null ? `${formatearPesos(f.monto)} · ` : "";
      return {
        ...base,
        detalle: `${monto}pidió el crédito el ${formatearFechaCorta(f.fecha)}${dias > 0 ? ` (hace ${textoDias(dias)})` : " (hoy)"}`,
        enlace: { href: "/admin/creditos", texto: "Revisar" },
        whatsappUrl: whatsapp(f.telefono),
        urgente: dias >= 3,
      };
    }
    case "sin_pago":
      return {
        ...base,
        detalle: `En «Operando» y sin pago registrado de ${nombreMes(f.fecha.slice(0, 7)).toLowerCase()}`,
        enlace: { href: "/admin/pagos", texto: "Registrar pago" },
        whatsappUrl: whatsapp(f.telefono),
        urgente: false,
      };
    case "entrega_pago": {
      const vencido = f.fecha < hoy;
      const monto = f.monto != null ? formatearPesos(f.monto) : "El pago";
      return {
        ...base,
        detalle: vencido
          ? `${monto} · se debía entregar el ${formatearFechaCorta(f.fecha)}`
          : `${monto} · se entrega hoy`,
        enlace: fichaAsociado,
        whatsappUrl: whatsapp(f.telefono),
        urgente: vencido,
      };
    }
    case "fin_conteo": {
      const dias = Math.max(diasEntre(hoy, f.fecha), 0);
      return {
        ...base,
        detalle: `Su conteo de 36 meses termina el ${formatearFechaCorta(f.fecha)} (faltan ${textoDias(dias)})`,
        enlace: fichaAsociado,
        whatsappUrl: whatsapp(f.telefono),
        urgente: dias <= 15,
      };
    }
    case "cumpleanos": {
      const dias = Math.max(diasEntre(hoy, f.fecha), 0);
      return {
        ...base,
        detalle:
          dias === 0
            ? "¡Cumple años hoy!"
            : dias === 1
              ? `Cumple años mañana (${formatearFechaCorta(f.fecha)})`
              : `Cumple años el ${formatearFechaCorta(f.fecha)}`,
        enlace: fichaAsociado,
        whatsappUrl: whatsapp(
          f.telefono,
          `¡Feliz cumpleaños, ${primerNombre(nombre)}! De parte de todo el equipo de Green Alliance te deseamos un gran día.`,
        ),
        urgente: dias === 0,
      };
    }
  }
}

export async function listarAlertasAutomaticas(
  supabase: SupabaseClient,
): Promise<{ grupos: GrupoAlertasAutomaticas[]; total: number; error: boolean }> {
  const { data, error } = await supabase.rpc("admin_alertas_automaticas");
  if (error) {
    if (esSinMigracion(error.code)) return { grupos: [], total: 0, error: false };
    registrar("error", { evento: "admin_alertas_auto_fallo", codigo: error.code, mensaje: error.message });
    return { grupos: [], total: 0, error: true };
  }
  const hoy = hoyBogota();
  const filas = ((data ?? []) as FilaCruda[]).map((f) => aFila(f, hoy)).filter((f): f is FilaAlertaAutomatica => !!f);
  const grupos = TIPOS_ALERTA_AUTOMATICA.map((tipo) => ({
    tipo,
    // Lo urgente primero; dentro de cada grupo, el orden de la base (por fecha).
    filas: filas.filter((f) => f.tipo === tipo).sort((a, b) => Number(b.urgente) - Number(a.urgente)),
  })).filter((g) => g.filas.length > 0);
  return { grupos, total: filas.length, error: false };
}

/** Solo el número, para la insignia del menú. */
export async function contarAlertasAutomaticas(supabase: SupabaseClient): Promise<number> {
  const { data, error } = await supabase.rpc("admin_alertas_automaticas");
  if (error) {
    if (!esSinMigracion(error.code)) {
      registrar("error", { evento: "admin_alertas_auto_conteo_fallo", codigo: error.code, mensaje: error.message });
    }
    return 0;
  }
  return (data ?? []).length;
}
