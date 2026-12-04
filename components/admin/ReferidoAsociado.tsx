import Link from "next/link";
import { NOMBRE_ESTADO_BONO, type ReferidoDeAsociado } from "@/lib/admin/referidos";

/**
 * Programa de referidos en la ficha del asociado (/admin/asociados/[id]):
 * su código, quién lo refirió y cuánto lleva. Solo el admin la ve.
 */
export function ReferidoAsociado({
  asociadoId,
  datos,
  meta,
}: {
  asociadoId: string;
  datos: ReferidoDeAsociado | "sin_migracion" | null;
  meta: number;
}) {
  return (
    <section aria-labelledby="titulo-referido-asociado" className="flex flex-col gap-3 rounded-20 bg-admin-superficie p-5.5">
      <h2 id="titulo-referido-asociado" className="m-0 text-12 font-semibold text-admin-texto-3">
        Código de referido
      </h2>
      {datos === "sin_migracion" ? (
        <p className="m-0 text-14 text-admin-texto-2">
          Falta aplicar en la base la migración 20261204100000 para ver el código aquí.
        </p>
      ) : datos === null ? (
        <p role="alert" className="m-0 text-14 text-admin-rojo-2">
          No pudimos cargar el código de referido. Intenta de nuevo.
        </p>
      ) : (
        <>
          {datos.codigo ? (
            <p className="m-0 flex flex-wrap items-baseline gap-2">
              <span data-testid="codigo-referido-admin" className="font-display text-22 font-semibold tracking-[0.08em] text-admin-texto">
                {datos.codigo}
              </span>
              <span className="text-13 text-admin-texto-3">{datos.personalizado ? "Personalizado" : "Aleatorio, sin personalizar"}</span>
            </p>
          ) : (
            <p className="m-0 text-14 text-admin-texto-2">
              {datos.puedeReferir ? "Todavía no tiene código." : "No tiene código: solo los asociados activos pueden referir."}
            </p>
          )}
          {datos.codigo || datos.validos > 0 || datos.enProceso > 0 ? (
            <p className="m-0 text-14 text-admin-texto-2">
              {datos.validos} de {meta} referidos válidos
              {datos.enProceso > 0 ? ` · ${datos.enProceso} en proceso` : ""}
              {datos.bonoEstado ? ` · Bono: ${NOMBRE_ESTADO_BONO[datos.bonoEstado]}` : ""}
            </p>
          ) : null}
          <p className="m-0 text-14 text-admin-texto-2">
            {datos.referidoPor ? (
              <>
                Lo refirió{" "}
                <Link href={`/admin/asociados/${datos.referidoPor.id}`} className="font-semibold text-admin-texto underline">
                  {datos.referidoPor.nombre}
                </Link>
                {datos.referidoPor.codigo ? ` (código ${datos.referidoPor.codigo})` : ""}.
              </>
            ) : (
              "Nadie lo refirió."
            )}
          </p>
          {datos.validos > 0 || datos.enProceso > 0 || datos.bonoEstado ? (
            <Link
              href={`/admin/referidos/${asociadoId}`}
              className="flex h-11.5 items-center justify-center self-start rounded-full px-5 text-14 font-semibold text-admin-texto no-underline shadow-[inset_0_0_0_1px_var(--ga-admin-borde)] hover:bg-white/[.06]"
            >
              Ver sus referidos
            </Link>
          ) : null}
        </>
      )}
    </section>
  );
}
