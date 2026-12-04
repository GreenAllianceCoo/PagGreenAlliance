import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { EncabezadoAdmin } from "@/components/admin/EncabezadoAdmin";
import { PaginaPerfil } from "@/components/perfil/PaginaPerfil";
import { fotoDemoDeQuienesSomos } from "@/lib/equipo/fotoDemo";
import { cargarMiPerfil } from "@/lib/equipo/perfil";

export const metadata: Metadata = {
  title: "Mi perfil · Panel de administración · Cooperativa Green Alliance",
};

/**
 * «Mi perfil» del admin y la secretaría (pedido de Sebas, 4-dic-2026): carné
 * del equipo, foto (por defecto la de «Quiénes somos») y sus datos. Un asesor
 * tiene el suyo en /asesor/perfil.
 */
export default async function AdminPerfilPage() {
  const { perfil } = await cargarMiPerfil();
  if (perfil.rol === "asesor") redirect("/asesor/perfil");
  const rol = perfil.rol === "secretario" ? "secretario" : "admin";

  return (
    <PaginaPerfil
      perfil={perfil}
      fotoPorDefecto={fotoDemoDeQuienesSomos(perfil.nombre, null)}
      encabezado={<EncabezadoAdmin nombre={perfil.nombre} seccion="perfil" rol={rol} />}
      volver={{ href: "/admin", texto: "Volver al panel" }}
    />
  );
}
