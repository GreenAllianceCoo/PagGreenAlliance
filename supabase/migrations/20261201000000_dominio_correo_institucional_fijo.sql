-- ============================================================
-- 2026-12-01 — Dominio FIJO del correo institucional (pedido de Sebas).
-- APLICADA en producción el 2026-12-01 (autorizada por Sebas).
--
-- En el registro y en las ediciones del admin el dominio queda bloqueado
-- según la institución; la base acepta solo ese dominio:
--   Policía:  correo.policia.gov.co
--   Ejército: ejercito.mil.co
-- (Antes también policia.gov.co y buzonejercito.mil.co; al 2026-12-01 ningún
-- correo guardado en perfiles ni en solicitudes_afiliacion los usaba.)
--
-- Solo cambia public.dominios_correo_institucional(), que ya usan el trigger
-- de solicitudes nuevas y las RPC de edición del admin, y el mensaje del
-- trigger. Debe coincidir con lib/validaciones/dominiosInstitucionales.ts.
-- Idempotente.
-- ============================================================

create or replace function public.dominios_correo_institucional(p_institucion public.institucion_afiliacion)
returns text[]
language sql
immutable
set search_path = ''
as $$
  select case p_institucion
           when 'policia'::public.institucion_afiliacion  then array['correo.policia.gov.co']
           when 'ejercito'::public.institucion_afiliacion then array['ejercito.mil.co']
         end;
$$;
comment on function public.dominios_correo_institucional(public.institucion_afiliacion) is
  'Dominio fijo del correo institucional por institución (2026-12-01).';

create or replace function public.validar_dominio_correo_afiliacion()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.correo_institucional is null then
    return new;
  end if;
  if not (lower(split_part(new.correo_institucional, '@', 2))
          = any (coalesce(public.dominios_correo_institucional(new.institucion), array[]::text[]))) then
    if new.institucion = 'ejercito'::public.institucion_afiliacion then
      raise exception 'Usa tu correo institucional del Ejército (@ejercito.mil.co)';
    else
      raise exception 'Usa tu correo institucional de la Policía (@correo.policia.gov.co)';
    end if;
  end if;
  return new;
end;
$$;
revoke all on function public.validar_dominio_correo_afiliacion() from public, anon, authenticated;
