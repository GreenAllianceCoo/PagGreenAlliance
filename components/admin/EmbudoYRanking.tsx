import Link from "next/link";
import { IconoSeccion } from "@/components/admin/IconoSeccion";
import { formatearPesos } from "@/lib/cuenta";
import { mesCorto, mesLargo } from "@/lib/admin/tendencias";
import { totalEmbudo, type MesEmbudo, type RankingAsesores } from "@/lib/admin/tableroExtra";

/** Estados de la solicitud de afiliación, en orden de avance, con su color. */
const PASOS = [
  { clave: "aprobada", nombre: "Aprobadas", clase: "bg-admin-verde" },
  { clave: "contactado", nombre: "Contactadas", clase: "bg-admin-azul" },
  { clave: "pendiente", nombre: "Esperando revisión", clase: "bg-admin-ambar" },
  { clave: "rechazada", nombre: "Rechazadas", clase: "bg-admin-rojo" },
] as const;

/**
 * Mejora D7: en qué paso van las solicitudes de afiliación de cada mes.
 * Una barra apilada por mes (largo = solicitudes recibidas, para comparar
 * meses) y la frase del mes en curso. El color va con su nombre en la
 * leyenda y en la ayuda de cada barra.
 */
export function EmbudoAfiliacion({ meses }: { meses: MesEmbudo[] | null }) {
  if (!meses || meses.length === 0) return null;
  const filas = [...meses].reverse();
  const actual = filas[0];
  const maximo = Math.max(1, ...filas.map(totalEmbudo));
  const totalActual = totalEmbudo(actual);
  return (
    <section aria-labelledby="embudo-afiliacion" className="flex min-w-0 flex-col gap-3 rounded-20 bg-admin-superficie p-5">
      <div className="flex flex-col gap-1">
        <h2 id="embudo-afiliacion" className="m-0 flex items-center gap-2.5 font-display text-18 font-semibold">
          <IconoSeccion seccion="afiliaciones" />
          En qué paso van las afiliaciones
        </h2>
        <p className="m-0 text-14 text-admin-texto-3">
          {totalActual === 0 ? (
            `Todavía no llegan solicitudes en ${mesLargo(actual.mes).split(" ")[0]}.`
          ) : (
            <>
              De <strong className="text-admin-texto">{totalActual}</strong> solicitudes de {mesLargo(actual.mes).split(" ")[0]}:{" "}
              {actual.pendiente} esperando revisión, {actual.contactado} contactadas, {actual.aprobada} aprobadas y {actual.rechazada} rechazadas.
            </>
          )}
        </p>
      </div>

      <ul className="m-0 flex list-none flex-wrap gap-x-4 gap-y-1 p-0 text-13 text-admin-texto-2" aria-label="Convenciones">
        {PASOS.map((p) => (
          <li key={p.clave} className="flex items-center gap-1.5">
            <span aria-hidden="true" className={`inline-block h-2.5 w-2.5 rounded-[3px] ${p.clase}`} />
            {p.nombre}
          </li>
        ))}
      </ul>

      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {filas.map((m) => {
          const total = totalEmbudo(m);
          return (
            <li key={m.mes} className="grid grid-cols-[4.5rem_minmax(0,1fr)_2.25rem] items-center gap-3 text-14">
              <span className="text-admin-texto-2">{mesCorto(m.mes)} {m.mes.slice(0, 4)}</span>
              <div
                role="img"
                aria-label={`${mesLargo(m.mes)}: ${total} solicitudes. ${PASOS.map((p) => `${m[p.clave]} ${p.nombre.toLowerCase()}`).join(", ")}`}
                className="flex h-4 overflow-hidden rounded-full bg-admin-superficie-2"
              >
                <div className="flex h-4 overflow-hidden rounded-full" style={{ width: `${(total / maximo) * 100}%` }}>
                  {PASOS.map((p) =>
                    m[p.clave] > 0 ? (
                      <span key={p.clave} className={`block h-4 ${p.clase}`} style={{ width: `${(m[p.clave] / Math.max(1, total)) * 100}%` }} />
                    ) : null,
                  )}
                </div>
              </div>
              <span className="text-right font-semibold">{total}</span>
            </li>
          );
        })}
      </ul>
      <Link href="/admin/afiliaciones" className="self-start text-14 font-semibold text-admin-verde-2 no-underline hover:underline">
        Revisar las que esperan →
      </Link>
    </section>
  );
}

/** Mejora D10: asesores del mes por asociados nuevos (y créditos desembolsados). */
export function RankingAsesoresMes({ ranking }: { ranking: RankingAsesores | null }) {
  if (!ranking) return null;
  const filas = ranking.asesores.slice(0, 10);
  const maximo = Math.max(1, ...filas.map((f) => f.asociadosNuevos));
  const nombreMes = mesLargo(ranking.mes).split(" ")[0];
  return (
    <section aria-labelledby="ranking-asesores" className="flex min-w-0 flex-col gap-3 rounded-20 bg-admin-superficie p-5">
      <div className="flex flex-col gap-1">
        <h2 id="ranking-asesores" className="m-0 flex items-center gap-2.5 font-display text-18 font-semibold">
          <IconoSeccion seccion="asesores" />
          Asesores de {nombreMes}
        </h2>
        <p className="m-0 text-14 text-admin-texto-3">Asociados nuevos y créditos desembolsados de sus asociados este mes.</p>
      </div>
      {filas.length === 0 ? (
        <p className="m-0 text-14 text-admin-texto-3">Este mes todavía no hay asociados nuevos ni desembolsos con asesor.</p>
      ) : (
        <ol className="m-0 flex list-none flex-col gap-1 p-0">
          {filas.map((f, i) => (
            <li
              key={f.asesorId}
              className="grid grid-cols-[1.5rem_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 rounded-12 px-2 py-2 text-14"
            >
              <span className={`text-center font-display text-16 font-semibold ${i === 0 ? "text-admin-ambar" : "text-admin-texto-3"}`}>{i + 1}</span>
              <span className="flex min-w-0 flex-col gap-1">
                <span className="truncate font-semibold text-admin-texto">{f.nombre}</span>
                <span aria-hidden="true" className="block h-1.5 rounded-full bg-admin-verde" style={{ width: `${Math.max(4, (f.asociadosNuevos / maximo) * 100)}%` }} />
              </span>
              <span className="text-right">
                <strong className="block text-admin-texto">
                  {f.asociadosNuevos} {f.asociadosNuevos === 1 ? "asociado" : "asociados"}
                </strong>
                <span className="block text-12 text-admin-texto-3">
                  {f.creditos} {f.creditos === 1 ? "crédito" : "créditos"} · {formatearPesos(f.montoDesembolsado)}
                </span>
              </span>
            </li>
          ))}
        </ol>
      )}
      <Link href="/admin/asesores" className="self-start text-14 font-semibold text-admin-verde-2 no-underline hover:underline">
        Ver asesores →
      </Link>
    </section>
  );
}
