-- ============================================================
-- 2026-12-04 — Código de referido en el detalle del asociado (admin).
-- PROPUESTA: NO APLICADA en producción. Va después de
-- 20261202000000_codigos_referido. Idempotente.
--
-- Pedido de Sebas: en /admin/asociados/[id] no se veía nada del programa
-- de referidos. El código se creaba solo cuando el asociado abría /cuenta,
-- así que el admin no tenía cómo verlo ni compartirlo. Esta función:
--  * crea el código del asociado si todavía no lo tiene (mismas reglas que
--    mi_codigo_referido(): solo asociados activos y no eliminados);
--  * devuelve el código, quién lo refirió a él, cuántos referidos válidos
--    y en proceso lleva y el estado de su bono.
-- Solo para admins (es_admin()); a los demás no les devuelve filas.
-- ============================================================

/** Crea el código aleatorio de un asociado si no tiene (uso interno). */
create or replace function public.asegurar_codigo_referido(p_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_intentos integer := 0;
begin
  if not public.puede_tener_codigo_referido(p_id) then
    return;
  end if;
  while not exists (select 1 from public.codigos_referido c where c.asociado_id = p_id) loop
    v_intentos := v_intentos + 1;
    if v_intentos > 20 then
      raise exception 'No se pudo generar el código de referido';
    end if;
    begin
      insert into public.codigos_referido (asociado_id, codigo)
      values (p_id, public.generar_codigo_referido())
      on conflict (asociado_id) do nothing;
    exception when unique_violation then
      null;   -- el código aleatorio ya existía: se intenta otro
    end;
  end loop;
end;
$$;
revoke all on function public.asegurar_codigo_referido(uuid) from public, anon, authenticated;

/** Referidos de un asociado para su ficha en el admin. */
create or replace function public.admin_referido_de_asociado(p_asociado uuid)
returns table (
  codigo               text,
  personalizado        boolean,
  puede_referir        boolean,
  referido_por_id      uuid,
  referido_por_nombre  text,
  referido_por_codigo  text,
  referidos_validos    integer,
  referidos_en_proceso integer,
  bono_estado          text
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if not public.es_admin() then
    return;
  end if;
  if not exists (select 1 from public.perfiles p where p.id = p_asociado) then
    return;
  end if;
  perform public.asegurar_codigo_referido(p_asociado);

  return query
    select c.codigo,
           c.personalizado_at is not null,
           public.puede_tener_codigo_referido(p.id),
           p.referido_por,
           rp.nombre_completo,
           rc.codigo,
           public.referidos_validos_interno(p.id),
           ((select count(*) from public.perfiles x
              where x.referido_por = p.id and x.activo and x.eliminado_at is null
                and not public.referido_es_valido(x.id))
            + (select count(*) from public.solicitudes_afiliacion s
                where s.referido_por = p.id
                  and s.estado in ('pendiente'::public.estado_afiliacion, 'contactado'::public.estado_afiliacion)))::int,
           b.estado
    from public.perfiles p
    left join public.codigos_referido c on c.asociado_id = p.id
    left join public.perfiles rp on rp.id = p.referido_por
    left join public.codigos_referido rc on rc.asociado_id = p.referido_por
    left join public.bonos_referido b on b.asociado_id = p.id
    where p.id = p_asociado;
end;
$$;
revoke all on function public.admin_referido_de_asociado(uuid) from public, anon;
grant execute on function public.admin_referido_de_asociado(uuid) to authenticated;
