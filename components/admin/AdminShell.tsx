import type { ReactNode } from "react";
import { AvisoGuardado } from "@/components/admin/AvisoGuardado";
import Image from "next/image";
import Link from "next/link";
import { cerrarSesion } from "@/app/cuenta/actions";
import { seccionesDelRol, type Seccion } from "./secciones";
import { EncabezadoAdmin } from "./EncabezadoAdmin";
import { IconoSeccion } from "./IconoSeccion";
import { BotonBuscarMenu, BuscadorAdmin } from "./BuscadorAdmin";
import { contarAlertasPendientes } from "@/lib/admin/alertas";
import { createClient } from "@/lib/supabase/server";

type AdminShellProps = {
  nombre: string;
  seccion: Seccion;
  /**
   * Contador de pendientes para el chip de la pestaña, SOLO de la sección
   * activa (pieza 2d): cada página ya carga su propia lista filtrada por
   * `estado`, así que cuando el filtro activo es «pendiente» ese mismo largo
   * de lista es el contador — sin ninguna consulta nueva. Las otras 4
   * secciones se quedan sin chip (no hay dato ya cargado para ellas en esta
   * página); un chip de las 5 secciones a la vez necesitaría una consulta
   * agregada nueva — TODO(backend: ver docs/auditorias/2026-09-25-backend-rediseno-c-plus.md,
   * fila «KPIs del admin» — para ga-funcionalidad-botones).
   */
  contadorSeccionActual?: number;
  /** Un secretario ve un menú reducido (Resumen, Afiliaciones, Créditos y Asociados). Por defecto, admin. */
  rol?: "admin" | "secretario";
  children: ReactNode;
};

const TONO_CHIP: Record<Seccion, string> = {
  resumen: "bg-admin-superficie-2 text-admin-texto-2",
  afiliaciones: "bg-admin-ambar-fondo text-admin-ambar",
  creditos: "bg-admin-verde-fondo text-admin-verde",
  asociados: "bg-admin-superficie-2 text-admin-texto-2",
  pagos: "bg-admin-superficie-2 text-admin-texto-2",
  alertas: "bg-admin-rojo-fondo text-admin-rojo-2",
  asesores: "bg-admin-superficie-2 text-admin-texto-2",
  convenios: "bg-admin-superficie-2 text-admin-texto-2",
  sorteo: "bg-admin-superficie-2 text-admin-texto-2",
  referidos: "bg-admin-ambar-fondo text-admin-ambar",
  plataforma: "bg-admin-superficie-2 text-admin-texto-2",
  historial: "bg-admin-superficie-2 text-admin-texto-2",
  cambios: "bg-admin-superficie-2 text-admin-texto-2",
  demo: "bg-admin-superficie-2 text-admin-texto-2",
  perfil: "bg-admin-superficie-2 text-admin-texto-2",
};

/**
 * Fondo, menú lateral y ancho del contenido del panel de administración en
 * modo oscuro (piezas 2d/3e–3h). En celular el menú lateral se reemplaza por
 * `EncabezadoAdmin` (barra + pestañas en píldora, pieza 3h «El admin en
 * celular»).
 */
export async function AdminShell({ nombre, seccion, contadorSeccionActual, rol = "admin", children }: AdminShellProps) {
  // Contador del menú «Alertas» (pieza 3m): pendientes de retiro anticipado y renovación, en todas las secciones.
  // El secretario no ve «Alertas»: no se consulta.
  const alertasPendientes = rol === "admin" ? await contarAlertasPendientes(await createClient()) : 0;
  const secciones = seccionesDelRol(rol);

  return (
    <div className="min-h-dvh bg-admin-fondo text-admin-texto lg:grid lg:grid-cols-[248px_minmax(0,1fr)]">
      <div className="lg:hidden">
        <EncabezadoAdmin nombre={nombre} seccion={seccion} alertasPendientes={alertasPendientes} rol={rol} conBuscador={false} />
      </div>

      <aside className="hidden flex-col gap-7 bg-admin-menu p-4 lg:flex">
        <Link href="/admin" aria-label="Ir al panel de administración" className="flex items-center gap-2.5 px-2">
          <Image src="/logos/blanco/green-alliance-isotipo-blanco.svg" alt="" width={34} height={34} className="h-[34px] w-[34px] shrink-0" />
          <Image
            src="/logos/blanco/green-alliance-wordmark-blanco.svg"
            alt="Cooperativa Green Alliance"
            width={150}
            height={24}
            className="h-auto w-[150px]"
          />
        </Link>

        <BotonBuscarMenu />

        <nav className="-mt-3 flex flex-col gap-0.5 text-15 font-semibold">
          {secciones.map((s) => {
            const activa = s.clave === seccion;
            // «Alertas» muestra siempre cuántas hay pendientes; las demás, el contador de su lista si están activas.
            const chip = s.clave === "alertas" ? (alertasPendientes > 0 ? alertasPendientes : undefined) : activa ? contadorSeccionActual : undefined;
            return (
              <Link
                key={s.href}
                href={s.href}
                aria-current={activa ? "page" : undefined}
                className={
                  "relative flex h-11 items-center justify-between gap-2 rounded-12 pl-1.5 pr-3 no-underline transition-colors duration-250 " +
                  (activa ? "bg-admin-superficie-2 text-white" : "text-admin-texto-2 hover:bg-admin-superficie hover:text-admin-texto")
                }
              >
                {activa ? <span aria-hidden="true" className="absolute -left-4 top-2 h-7 w-1 rounded-r-full bg-admin-verde" /> : null}
                <span className="flex min-w-0 items-center gap-2.5">
                  <IconoSeccion seccion={s.clave} />
                  {s.etiqueta}
                </span>
                {chip !== undefined ? (
                  <span
                    className={
                      "flex h-[22px] min-w-[24px] items-center justify-center rounded-full px-1.5 text-12 " + TONO_CHIP[s.clave]
                    }
                  >
                    {chip}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </nav>

        <div className="mt-auto flex flex-col gap-2.5 rounded-14 bg-admin-superficie p-3.5">
          <div className="flex items-center gap-2.5">
            <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-admin-verde font-display text-15 font-semibold text-admin-menu">
              {nombre.trim().charAt(0).toUpperCase() || "A"}
            </span>
            <span className="truncate text-14 font-semibold">{nombre}</span>
          </div>
          {/* No hay dato de género en `perfiles`: se deja un rótulo neutro
              (el diseño usa «Administradora» como ejemplo de María Fernanda López). */}
          <span className="text-13 text-admin-texto-3">{rol === "secretario" ? "Secretaría" : "Administrador"}</span>
          <form action={cerrarSesion}>
            <button
              type="submit"
              className="flex h-10 w-full items-center justify-center rounded-10 text-14 font-semibold shadow-[inset_0_0_0_1px_var(--ga-admin-borde)] hover:bg-admin-superficie-2"
            >
              Salir
            </button>
          </form>
        </div>
      </aside>

      {/* Una sola ventana del buscador para escritorio y celular (Ctrl+K / ⌘K). */}
      <BuscadorAdmin rol={rol} />

      <main id="contenido" tabIndex={-1} className="flex flex-col gap-5 px-4 py-5 lg:gap-5 lg:px-[30px] lg:py-[30px]">{children}</main>
      <AvisoGuardado />
    </div>
  );
}
