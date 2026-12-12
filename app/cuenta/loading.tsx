/**
 * P8 · Esqueleto gris de /cuenta mientras carga (tarjetas del inicio del
 * asociado). Usa `bg-ga-superficie` para respetar el modo oscuro.
 */
export default function CargandoCuenta() {
  return (
    <div role="status" aria-label="Cargando" className="min-h-dvh bg-ga-fondo-suave px-4 py-5 lg:px-10 lg:py-8">
      <div className="mx-auto flex max-w-[1120px] flex-col gap-4">
        <div className="h-[56px] rounded-20 bg-ga-superficie motion-safe:animate-pulse" />
        <div className="h-[180px] rounded-26 bg-ga-superficie motion-safe:animate-pulse" />
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="h-[150px] rounded-26 bg-ga-superficie motion-safe:animate-pulse" />
          <div className="h-[150px] rounded-26 bg-ga-superficie motion-safe:animate-pulse" />
        </div>
        <span className="sr-only">Cargando…</span>
      </div>
    </div>
  );
}
