import { redirect } from "next/navigation";

/**
 * «¿Quiénes somos?» ahora vive en la página principal, entre convenios y sedes
 * (pedido de Sebas, 10-dic). Esta dirección se conserva para los enlaces que ya
 * se compartieron y lleva directo a esa sección.
 */
export default function QuienesSomosPage() {
  redirect("/#c-quienes-somos");
}
