import type { Metadata } from "next";
import { normalizarCodigoSeguimiento } from "@/lib/afiliacion/seguimiento";
import { WHATSAPP_NUMERO, WHATSAPP_URL } from "@/lib/config";
import { FormularioSeguimiento } from "./FormularioSeguimiento";

export const metadata: Metadata = {
  title: "¿Cómo va mi solicitud? · Cooperativa Green Alliance",
  robots: { index: false },
};

// Público (P3). El enlace de «Solicitud enviada» trae ?codigo=…; la cédula
// siempre la escribe la persona (no viaja en la URL).
export default async function SeguimientoPage({
  searchParams,
}: {
  searchParams: Promise<{ codigo?: string | string[] }>;
}) {
  const { codigo } = await searchParams;
  const inicial = normalizarCodigoSeguimiento(typeof codigo === "string" ? codigo : "") ?? "";
  return <FormularioSeguimiento codigoInicial={inicial} whatsapp={WHATSAPP_NUMERO} whatsappUrl={WHATSAPP_URL} />;
}
