-- ============================================================
-- Resumen del admin, mejoras D7, D9 y D10 (pedido de Sebas 2026-12-11).
--
--   D7  admin_embudo_afiliacion(p_meses): en qué paso van las solicitudes
--       de afiliación recibidas cada mes (pendiente, contactado,
--       aprobada, rechazada). Solo conteos.
--   D9  metas_mensuales + admin_metas_mes(): meta de asociados nuevos y
--       de desembolsos de cada mes. La pone el admin desde el Resumen
--       con admin_guardar_meta_mes(); queda en el registro de cambios.
--   D10 admin_ranking_asesores(p_mes): asociados nuevos y créditos
--       desembolsados del mes por asesor (nombre del asesor y cifras).
--
-- Lo leen admin y secretario; las metas solo las cambia el admin.
-- Si no se corre, el Resumen sigue funcionando sin esos tres cuadros.
-- ============================================================

-- ------------------------------------------------------------
-- D7. Embudo de afiliación por mes de llegada.
-- ------------------------------------------------------------
create or replace function public.admin_embudo_afiliacion(p_meses integer default 6)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_mes date := date_trunc('month', now() at time zone 'America/Bogota')::date;
  v_resultado jsonb;
begin
  if not coalesce(public.es_admin_o_secretario(), false) then
    raise exception 'Solo el equipo administrativo puede ver el embudo' using errcode = '42501';
  end if;
  if p_meses is null or p_meses < 1 or p_meses > 24 then
    raise exception 'p_meses debe estar entre 1 y 24' using errcode = '22023';
  end if;

  with meses as (
    select gs::date as ini,
           (gs::timestamp at time zone 'America/Bogota') as ini_ts,
           ((gs + interval '1 month')::timestamp at time zone 'America/Bogota') as fin_ts
      from generate_series((v_mes - make_interval(months => p_meses - 1))::timestamp, v_mes::timestamp, interval '1 month') gs
  )
  select coalesce(jsonb_agg(jsonb_build_object(
           'mes', to_char(m.ini, 'YYYY-MM'),
           'pendiente', coalesce(x.pendiente, 0),
           'contactado', coalesce(x.contactado, 0),
           'aprobada', coalesce(x.aprobada, 0),
           'rechazada', coalesce(x.rechazada, 0)
         ) order by m.ini), '[]'::jsonb)
    into v_resultado
    from meses m
    left join lateral (
      select count(*) filter (where a.estado = 'pendiente'::public.estado_afiliacion) as pendiente,
             count(*) filter (where a.estado = 'contactado'::public.estado_afiliacion) as contactado,
             count(*) filter (where a.estado = 'aprobada'::public.estado_afiliacion) as aprobada,
             count(*) filter (where a.estado = 'rechazada'::public.estado_afiliacion) as rechazada
        from public.solicitudes_afiliacion a
       where a.created_at >= m.ini_ts and a.created_at < m.fin_ts
    ) x on true;

  return v_resultado;
end;
$$;

revoke all on function public.admin_embudo_afiliacion(integer) from public, anon;
grant execute on function public.admin_embudo_afiliacion(integer) to authenticated;

-- ------------------------------------------------------------
-- D9. Metas del mes.
-- ------------------------------------------------------------
create table if not exists public.metas_mensuales (
  -- Primer día del mes (2026-12-01 = diciembre de 2026).
  mes               date primary key check (extract(day from mes) = 1),
  meta_asociados    integer check (meta_asociados is null or meta_asociados between 1 and 100000),
  meta_desembolsos  numeric(14, 0) check (meta_desembolsos is null or meta_desembolsos between 1 and 100000000000),
  actualizado_por   uuid references public.perfiles (id) on delete set null,
  actualizado_at    timestamptz not null default now()
);
comment on table public.metas_mensuales is
  'Meta de asociados nuevos y de desembolsos (pesos) de cada mes para el Resumen del admin. Solo se cambia con admin_guardar_meta_mes().';

alter table public.metas_mensuales enable row level security;
revoke all on public.metas_mensuales from public, anon, authenticated;
grant select on public.metas_mensuales to authenticated;
drop policy if exists metas_mensuales_select_equipo on public.metas_mensuales;
create policy metas_mensuales_select_equipo on public.metas_mensuales
  for select to authenticated using (coalesce((select public.es_admin_o_secretario()), false));

-- Cada cambio queda en /admin/registro (mismo disparador que las demás tablas de configuración).
drop trigger if exists tr_registro_metas_mensuales on public.metas_mensuales;
create trigger tr_registro_metas_mensuales
  after insert or update or delete on public.metas_mensuales
  for each row execute function public.registrar_cambio('mes', 'actualizado_por,actualizado_at', '');

create or replace function public.admin_guardar_meta_mes(
  p_mes date,
  p_meta_asociados integer,
  p_meta_desembolsos numeric
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not coalesce((select public.es_admin()), false) then
    raise exception 'Solo el administrador puede cambiar las metas' using errcode = '42501';
  end if;
  if p_mes is null or extract(day from p_mes) <> 1 then
    raise exception 'El mes no es válido' using errcode = '22023';
  end if;
  if p_meta_asociados is not null and (p_meta_asociados < 1 or p_meta_asociados > 100000) then
    raise exception 'La meta de asociados debe estar entre 1 y 100.000' using errcode = '22023';
  end if;
  if p_meta_desembolsos is not null and (p_meta_desembolsos < 1 or p_meta_desembolsos > 100000000000) then
    raise exception 'La meta de desembolsos no es válida' using errcode = '22023';
  end if;

  if p_meta_asociados is null and p_meta_desembolsos is null then
    delete from public.metas_mensuales where mes = p_mes;
    return;
  end if;

  insert into public.metas_mensuales (mes, meta_asociados, meta_desembolsos, actualizado_por, actualizado_at)
  values (p_mes, p_meta_asociados, round(p_meta_desembolsos), auth.uid(), now())
  on conflict (mes) do update
     set meta_asociados = excluded.meta_asociados,
         meta_desembolsos = excluded.meta_desembolsos,
         actualizado_por = excluded.actualizado_por,
         actualizado_at = excluded.actualizado_at;
end;
$$;

revoke all on function public.admin_guardar_meta_mes(date, integer, numeric) from public, anon;
grant execute on function public.admin_guardar_meta_mes(date, integer, numeric) to authenticated;

-- Meta del mes en curso y lo que va (asociados nuevos y desembolsado).
create or replace function public.admin_metas_mes()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_hoy date := (now() at time zone 'America/Bogota')::date;
  v_mes date := date_trunc('month', now() at time zone 'America/Bogota')::date;
  v_ini_ts timestamptz := (v_mes::timestamp at time zone 'America/Bogota');
  v_fin_ts timestamptz := ((v_mes + interval '1 month')::timestamp at time zone 'America/Bogota');
  v_meta public.metas_mensuales;
begin
  if not coalesce(public.es_admin_o_secretario(), false) then
    raise exception 'Solo el equipo administrativo puede ver las metas' using errcode = '42501';
  end if;

  select * into v_meta from public.metas_mensuales where mes = v_mes;

  return jsonb_build_object(
    'mes', to_char(v_mes, 'YYYY-MM'),
    'dia', extract(day from v_hoy)::int,
    'dias_mes', extract(day from (v_mes + interval '1 month' - interval '1 day'))::int,
    'meta_asociados', v_meta.meta_asociados,
    'meta_desembolsos', v_meta.meta_desembolsos,
    'asociados', (select count(*) from public.perfiles p
                   where p.rol = 'asociado'::public.rol_usuario
                     and p.created_at >= v_ini_ts and p.created_at < v_fin_ts),
    'desembolsado', (select coalesce(sum(s.monto_solicitado), 0) from public.solicitudes_credito s
                      where s.fecha_desembolso >= v_mes and s.fecha_desembolso < (v_mes + interval '1 month')::date)
  );
end;
$$;

revoke all on function public.admin_metas_mes() from public, anon;
grant execute on function public.admin_metas_mes() to authenticated;

-- ------------------------------------------------------------
-- D10. Ranking de asesores del mes.
-- Asociados nuevos = perfiles de asociado creados en el mes con ese asesor.
-- Créditos = desembolsados en el mes a asociados de ese asesor.
-- ------------------------------------------------------------
create or replace function public.admin_ranking_asesores(p_mes date default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_mes date := coalesce(date_trunc('month', p_mes)::date, date_trunc('month', now() at time zone 'America/Bogota')::date);
  v_ini_ts timestamptz;
  v_fin_ts timestamptz;
  v_resultado jsonb;
begin
  if not coalesce(public.es_admin_o_secretario(), false) then
    raise exception 'Solo el equipo administrativo puede ver el ranking' using errcode = '42501';
  end if;
  v_ini_ts := (v_mes::timestamp at time zone 'America/Bogota');
  v_fin_ts := ((v_mes + interval '1 month')::timestamp at time zone 'America/Bogota');

  with nuevos as (
    select p.asesor_id, count(*) as n
      from public.perfiles p
     where p.rol = 'asociado'::public.rol_usuario
       and p.asesor_id is not null
       and p.created_at >= v_ini_ts and p.created_at < v_fin_ts
     group by p.asesor_id
  ), creditos as (
    select p.asesor_id, count(*) as n, coalesce(sum(s.monto_solicitado), 0) as monto
      from public.solicitudes_credito s
      join public.perfiles p on p.id = s.asociado_id
     where p.asesor_id is not null
       and s.fecha_desembolso >= v_mes and s.fecha_desembolso < (v_mes + interval '1 month')::date
     group by p.asesor_id
  ), filas as (
    select a.id, a.nombre_completo,
           coalesce(n.n, 0) as nuevos,
           coalesce(c.n, 0) as creditos,
           coalesce(c.monto, 0) as monto
      from public.perfiles a
      left join nuevos n on n.asesor_id = a.id
      left join creditos c on c.asesor_id = a.id
     where (n.n is not null or c.n is not null)
  )
  select coalesce(jsonb_agg(jsonb_build_object(
           'asesor_id', f.id,
           'nombre', f.nombre_completo,
           'asociados_nuevos', f.nuevos,
           'creditos', f.creditos,
           'monto_desembolsado', f.monto
         ) order by f.nuevos desc, f.monto desc, f.nombre_completo), '[]'::jsonb)
    into v_resultado
    from filas f;

  return jsonb_build_object('mes', to_char(v_mes, 'YYYY-MM'), 'asesores', v_resultado);
end;
$$;

revoke all on function public.admin_ranking_asesores(date) from public, anon;
grant execute on function public.admin_ranking_asesores(date) to authenticated;
