/**
 * P8 · Esqueleto gris mientras carga una página del admin (app/admin/loading.tsx).
 * Mismo esqueleto general que AdminShell: menú a la izquierda en escritorio,
 * tarjetas y una tabla. Alturas fijas en px (Safari viejo).
 */
function Bloque({ className = "" }: { className?: string }) {
  return <div className={`rounded-16 bg-admin-superficie motion-safe:animate-pulse ${className}`} />;
}

export function EsqueletoAdmin() {
  return (
    <div
      role="status"
      aria-label="Cargando"
      className="min-h-dvh bg-admin-fondo lg:grid lg:grid-cols-[248px_minmax(0,1fr)]"
    >
      <div className="h-[60px] bg-admin-menu lg:hidden" />
      <aside className="hidden flex-col gap-4 bg-admin-menu p-4 lg:flex">
        <div className="h-[34px] w-[140px] rounded-12 bg-admin-superficie-2" />
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="h-[36px] rounded-12 bg-admin-superficie-2 opacity-60" />
        ))}
      </aside>
      <div className="flex flex-col gap-5 px-4 py-5 lg:px-[30px] lg:py-[30px]">
        <div className="h-[32px] w-[220px] rounded-12 bg-admin-superficie motion-safe:animate-pulse" />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
          {Array.from({ length: 4 }, (_, i) => (
            <Bloque key={i} className="h-[104px]" />
          ))}
        </div>
        <Bloque className="h-[260px]" />
        <Bloque className="h-[180px]" />
        <span className="sr-only">Cargando…</span>
      </div>
    </div>
  );
}
