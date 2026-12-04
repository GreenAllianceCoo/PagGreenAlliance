import type { ListaExportar } from "@/lib/exportar/listasTabla";

const CLASE =
  "flex h-10 items-center gap-2 rounded-full px-4 text-14 font-semibold text-admin-texto no-underline shadow-[inset_0_0_0_1px_var(--ga-admin-borde)] hover:bg-white/[.06] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ga-admin-verde)]";

/**
 * «Descargar Excel» y «CSV» de una lista del admin (solo se pinta para el admin).
 * Lleva los mismos filtros que se están viendo. Cada descarga queda en el
 * registro de cambios (app/admin/exportar/[lista]/route.ts).
 */
export function BotonesExportar({ lista, filtros = {} }: { lista: ListaExportar; filtros?: Record<string, string | undefined> }) {
  const enlace = (formato: "xlsx" | "csv") => {
    const p = new URLSearchParams({ formato });
    for (const [clave, valor] of Object.entries(filtros)) if (valor) p.set(clave, valor);
    return `/admin/exportar/${lista}?${p.toString()}`;
  };
  return (
    <div role="group" aria-label="Descargar esta lista" className="flex flex-wrap items-center gap-2">
      <a href={enlace("xlsx")} download className={CLASE}>
        <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 3v12" />
          <path d="m7 10 5 5 5-5" />
          <path d="M5 21h14" />
        </svg>
        Descargar Excel
      </a>
      <a href={enlace("csv")} download className={CLASE}>
        CSV
      </a>
    </div>
  );
}
