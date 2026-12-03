-- ============================================================
-- ga-auditor-supabase, 2026-09-29 — Requerimientos de Ricardo (spec §2.9, §6).
-- Va después de 20260929100000_perfiles_atiende_asociados.sql.
--
-- Ricardo Varón sigue siendo ADMIN y además atiende asociados: aparece en
-- el desplegable «Asesor» de /afiliacion y puede tener clientes (asesor_id).
--
-- 2026-12-03 (revisión de seguridad): esta migración ya se aplicó en
-- producción el 2026-09-29 y marcó su fila con atiende_asociados = true.
-- Buscaba la fila por la cédula real, que se quitó del repositorio porque
-- es público. Ahora no hace nada: el dato vive en la base (y en sus
-- respaldos). Para marcar a otro admin, usa el interruptor «Atiende
-- asociados» de /admin/asesores.
-- Los asesores nuevos (Miguel Rueda, Rafael González, Nany Barón) NO se
-- crean aquí: los crea Sebas desde /admin/asesores (spec §6).
-- ============================================================

do $$
begin
  raise notice '20260929100700: sin cambios (ya aplicada; ver comentario).';
end $$;
