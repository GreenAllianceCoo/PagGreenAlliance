import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { EncabezadoAsesor } from "@/components/asesor/EncabezadoAsesor";
import { PaginaPerfil } from "@/components/perfil/PaginaPerfil";
import { fotoDemoDeQuienesSomos } from "@/lib/equipo/fotoDemo";
import { cargarMiPerfil } from "@/lib/equipo/perfil";
import { cerrarSesionAsesor } from "../actions";

export const metadata: Metadata = {
  title: "Mi perfil · Cooperativa Green Alliance",
};

/**
 * «Mi perfil» del asesor (pedido de Sebas, 4-dic-2026): carné del equipo, foto
 * (por defecto la que ya tiene en «Quiénes somos») y sus datos. Admin y
 * secretaría tienen el suyo en /admin/perfil.
 */
export default async function AsesorPerfilPage() {
  const { perfil } = await cargarMiPerfil();
  if (perfil.rol !== "asesor") redirect("/admin/perfil");

  return (
    <PaginaPerfil
      perfil={perfil}
      fotoPorDefecto={fotoDemoDeQuienesSomos(perfil.nombre, null)}
      encabezado={
        <EncabezadoAsesor nombre={perfil.nombre} accionSalir={cerrarSesionAsesor} perfil={{ href: "/asesor/perfil", fotoUrl: perfil.fotoUrl, actual: true }} />
      }
      volver={{ href: "/asesor", texto: "Volver a mis clientes" }}
    />
  );
}
