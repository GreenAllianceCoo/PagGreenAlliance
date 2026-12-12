import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AfiliacionEnviada } from "@/components/pantallas/AfiliacionEnviada";
import { leerFlashAfiliacion } from "@/lib/afiliacion/flash";
import { TIEMPO_RESPUESTA } from "@/lib/config";

export const metadata: Metadata = {
  title: "Solicitud enviada · Cooperativa Green Alliance",
};

export default async function AfiliacionEnviadaPage() {
  // Correo enmascarado del envío (cookie de 10 min). Si se entra directo → /afiliacion.
  const flash = await leerFlashAfiliacion();
  if (!flash) redirect("/afiliacion");

  return (
    <AfiliacionEnviada
      correoEnmascarado={flash.correoEnmascarado}
      codigo={flash.codigo}
      tiempoRespuesta={TIEMPO_RESPUESTA}
    />
  );
}
