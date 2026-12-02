import type { Metadata } from "next";
import { connection } from "next/server";
import { asesoresParaAfiliacion } from "@/lib/afiliacion/asesores";
import { gradosParaAfiliacion } from "@/lib/grados";
import { formatoCodigoValido, normalizarCodigoReferido } from "@/lib/referidos/codigo";
import { cargarProgramaReferidos } from "@/lib/referidos/servidor";
import { FormularioAfiliacion } from "./FormularioAfiliacion";

export const metadata: Metadata = {
  title: "Quiero afiliarme · Cooperativa Green Alliance",
};

export default async function AfiliacionPage({ searchParams }: { searchParams: Promise<{ ref?: string | string[] }> }) {
  // Se genera en cada visita (no en el build): los grados salen del catálogo
  // `grados` (con su institución) y los asesores de `obtener_asesores_publico()`
  // (asesores + admins que atienden asociados, spec-requerimientos-ricardo §2.9).
  await connection();
  const [grados, asesores, programa, { ref }] = await Promise.all([
    gradosParaAfiliacion(),
    asesoresParaAfiliacion(),
    cargarProgramaReferidos(),
    searchParams,
  ]);
  // Enlace compartido por un afiliado: /afiliacion?ref=CODIGO deja el código escrito.
  const ref1 = normalizarCodigoReferido(typeof ref === "string" ? ref : "");
  const referidos = programa.activo
    ? { meta: programa.meta, monto: programa.monto, codigoInicial: formatoCodigoValido(ref1) ? ref1 : "" }
    : null;
  return <FormularioAfiliacion grados={grados} asesores={asesores} referidos={referidos} />;
}
