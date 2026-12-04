/**
 * Cambio de página (dic-2026): cada vez que se entra a otra sección del sitio,
 * el contenido aparece con un fundido de 400 ms en vez de saltar.
 * Solo opacidad: un transform aquí movería todo lo que es `position: fixed`
 * (barra inferior, botón de WhatsApp, ventanas). Con prefers-reduced-motion
 * no se anima.
 */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="motion-safe:animate-ga-pagina">{children}</div>;
}
