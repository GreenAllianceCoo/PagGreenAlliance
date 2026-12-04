import "server-only";
import { NOMBRES_EMBAJADORES } from "@/components/pantallas/landing/quienesSomosData";
import { registrar } from "@/lib/servidor/registro";
import { crearClienteAdmin } from "@/lib/supabase/admin";
import { urlFotoEquipo } from "./fotos";

/** Un integrante de «Embajadores» en /quienes-somos (sin cédula, correo ni celular). */
export type Embajador = { id: string; nombre: string; descripcion: string | null; foto: string };

/**
 * Embajadores de /quienes-somos: los asesores activos y visibles que el admin
 * maneja en /admin/asesores (`obtener_equipo_publico()`, solo service_role,
 * porque la página no tiene sesión). Si la función todavía no existe en la
 * base (migración sin aplicar) o la consulta falla, se muestra la lista fija
 * de antes para que la página nunca quede vacía.
 */
export async function embajadoresQuienesSomos(): Promise<Embajador[]> {
  const respaldo = NOMBRES_EMBAJADORES.map((nombre) => ({
    id: nombre,
    nombre,
    descripcion: null,
    foto: urlFotoEquipo(null),
  }));
  try {
    const { data, error } = await crearClienteAdmin().rpc("obtener_equipo_publico");
    if (error) {
      registrar("error", { evento: "equipo_publico_fallo", codigo: error.code, mensaje: error.message });
      return respaldo;
    }
    return ((data ?? []) as { id: string; nombre: string; descripcion: string | null; foto_path: string | null }[]).map(
      (p) => ({ id: p.id, nombre: p.nombre, descripcion: p.descripcion, foto: urlFotoEquipo(p.foto_path) }),
    );
  } catch (error) {
    registrar("error", { evento: "equipo_publico_fallo", mensaje: error instanceof Error ? error.message : String(error) });
    return respaldo;
  }
}
