import "server-only";
import { VisitasSitio } from "@/components/admin/VisitasSitio";
import { cargarVisitas } from "@/lib/admin/visitas";

/**
 * Pide las visitas a Vercel en el servidor (el token nunca sale de aquí) y se
 * muestra dentro de un <Suspense>: si Vercel tarda, el resto del Resumen no espera.
 */
export async function VisitasSitioServidor({ mostrarAyuda }: { mostrarAyuda: boolean }) {
  const resultado = await cargarVisitas();
  return <VisitasSitio resultado={resultado} mostrarAyuda={mostrarAyuda} />;
}

/** Mientras llegan las visitas: un bloque gris del mismo alto aproximado (px fijos, Safari viejo). */
export function EsqueletoVisitas() {
  return (
    <div role="status" aria-label="Cargando visitas" className="h-[420px] rounded-20 bg-admin-superficie motion-safe:animate-pulse">
      <span className="sr-only">Cargando visitas…</span>
    </div>
  );
}
