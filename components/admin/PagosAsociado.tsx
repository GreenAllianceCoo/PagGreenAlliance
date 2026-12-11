import { BotonPagoDelMes, TarjetaPagoMes } from "./PagosMes";
import { mesDeFecha, mesesParaElegir, type PagoMesAdmin } from "@/lib/pagosMes";
import type { FechaISO } from "@/lib/fechas";

/**
 * «Pagos del mes» en la ficha del asociado (/admin/asociados/[id]): botón «Pago del mes»
 * y todos los pagos registrados con sus valores. Solo el admin la ve.
 */
export function PagosAsociado({
  asociadoId,
  nombre,
  hoy,
  datos,
}: {
  asociadoId: string;
  nombre: string;
  hoy: FechaISO;
  datos: { ok: true; pagos: PagoMesAdmin[] } | { ok: false; sinMigracion: boolean };
}) {
  return (
    <section aria-labelledby="titulo-pagos-asociado" className="flex flex-col gap-3 rounded-20 bg-admin-superficie p-5.5">
      <h2 id="titulo-pagos-asociado" className="m-0 text-12 font-semibold text-admin-texto-3">
        Pagos del mes
      </h2>
      {!datos.ok ? (
        <p role="alert" className="m-0 text-14 text-admin-rojo-2">
          {datos.sinMigracion
            ? "Falta aplicar en la base la migración 20261211000000 para registrar pagos."
            : "No pudimos cargar los pagos. Intenta de nuevo."}
        </p>
      ) : (
        <>
          <BotonPagoDelMes
            asociadoId={asociadoId}
            nombre={nombre}
            meses={mesesParaElegir(hoy)}
            mesInicial={mesDeFecha(hoy)}
            hoy={hoy}
          />
          {datos.pagos.length === 0 ? (
            <p className="m-0 text-14 text-admin-texto-2">Todavía no tiene pagos registrados.</p>
          ) : (
            <div className="flex flex-col">
              {datos.pagos.map((p) => (
                <TarjetaPagoMes key={p.id} pago={p} />
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}
