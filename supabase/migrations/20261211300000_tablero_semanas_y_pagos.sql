-- ============================================================
-- Tablero del Resumen (pedidos de Sebas 2026-12-11). Dos funciones nuevas,
-- solo lectura, sin datos personales:
--   1. admin_tendencias_semanas(): la vista de 3 meses va por semanas.
--   2. admin_pagos_resumen(): «Pagos del mes» en el Resumen (mejora D6).
-- No cambia tablas ni datos. Si no se corre, el Resumen sigue funcionando
-- (3 meses se ve por mes y no sale el cuadro de pagos).
--
-- 1. Semanas
--
-- admin_tendencias_semanas(p_semanas) devuelve, para las últimas
-- p_semanas semanas (lunes a domingo, hora de Bogotá, incluida la semana
-- en curso), los mismos conteos y sumas que admin_tendencias_resumen().
-- Sin datos personales. La ven admin y secretario.
--
-- Cada elemento del arreglo:
--   semana               'AAAA-MM-DD' (lunes de la semana)
--   afiliaciones, nuevos_asociados, monto_solicitado,
--   monto_aprobado, monto_desembolsado   (igual que por mes)
-- ============================================================

create or replace function public.admin_tendencias_semanas(p_semanas integer default 14)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_ini date;
  v_resultado jsonb;
begin
  if not coalesce(public.es_admin_o_secretario(), false) then
    raise exception 'Solo el equipo administrativo puede ver las tendencias' using errcode = '42501';
  end if;
  if p_semanas is null or p_semanas < 1 or p_semanas > 30 then
    raise exception 'p_semanas debe estar entre 1 y 30' using errcode = '22023';
  end if;

  -- date_trunc('week') empieza el lunes.
  v_ini := (date_trunc('week', now() at time zone 'America/Bogota')
            - make_interval(weeks => p_semanas - 1))::date;

  with semanas as (
    select gs::date as ini,
           (gs + interval '1 week')::date as fin,
           (gs::timestamp at time zone 'America/Bogota') as ini_ts,
           ((gs + interval '1 week')::timestamp at time zone 'America/Bogota') as fin_ts
      from generate_series(v_ini::timestamp,
                           date_trunc('week', now() at time zone 'America/Bogota'),
                           interval '1 week') gs
  )
  select coalesce(jsonb_agg(jsonb_build_object(
           'semana', to_char(w.ini, 'YYYY-MM-DD'),
           'afiliaciones', (select count(*) from public.solicitudes_afiliacion a
                             where a.created_at >= w.ini_ts and a.created_at < w.fin_ts),
           'nuevos_asociados', (select count(*) from public.perfiles p
                                 where p.rol = 'asociado'::public.rol_usuario
                                   and p.created_at >= w.ini_ts and p.created_at < w.fin_ts),
           'monto_solicitado', (select coalesce(sum(s.monto_solicitado), 0) from public.solicitudes_credito s
                                 where s.fecha_solicitud >= w.ini_ts and s.fecha_solicitud < w.fin_ts),
           'monto_aprobado', (select coalesce(sum(s.monto_solicitado), 0) from public.solicitudes_credito s
                               where s.estado = 'aprobado'::public.estado_solicitud
                                 and s.fecha_respuesta >= w.ini_ts and s.fecha_respuesta < w.fin_ts),
           'monto_desembolsado', (select coalesce(sum(s.monto_solicitado), 0) from public.solicitudes_credito s
                                   where s.fecha_desembolso >= w.ini and s.fecha_desembolso < w.fin)
         ) order by w.ini), '[]'::jsonb)
    into v_resultado
    from semanas w;

  return v_resultado;
end;
$$;

revoke all on function public.admin_tendencias_semanas(integer) from public, anon;
grant execute on function public.admin_tendencias_semanas(integer) to authenticated;


-- ============================================================
-- 2. Pagos del mes en el Resumen (D6). Solo admin (igual que /admin/pagos).
--
-- Devuelve:
--   meses[]        últimos p_meses meses (por el mes del desprendible):
--                  mes 'AAAA-MM', pagos (cuántos), recibido (suma del
--                  desprendible), entregado (suma de lo del asociado),
--                  cooperativa (suma del 30 %)
--   operando       asociados activos con proceso en «operando» hoy
--   con_pago_mes   de esos, cuántos ya tienen pago registrado este mes
--   por_entregar   pagos con fecha de entrega de hoy en adelante:
--                  { conteo, monto } (monto = lo del asociado)
-- ============================================================

create or replace function public.admin_pagos_resumen(p_meses integer default 12)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_hoy date := (now() at time zone 'America/Bogota')::date;
  v_mes date := date_trunc('month', now() at time zone 'America/Bogota')::date;
  v_ini date;
  v_meses jsonb;
begin
  if not coalesce((select public.es_admin()), false) then
    raise exception 'Solo el administrador puede ver los pagos del mes' using errcode = '42501';
  end if;
  if p_meses is null or p_meses < 1 or p_meses > 24 then
    raise exception 'p_meses debe estar entre 1 y 24' using errcode = '22023';
  end if;

  v_ini := (v_mes - make_interval(months => p_meses - 1))::date;

  select coalesce(jsonb_agg(jsonb_build_object(
           'mes', to_char(m.ini, 'YYYY-MM'),
           'pagos', coalesce(x.pagos, 0),
           'recibido', coalesce(x.recibido, 0),
           'entregado', coalesce(x.entregado, 0),
           'cooperativa', coalesce(x.cooperativa, 0)
         ) order by m.ini), '[]'::jsonb)
    into v_meses
    from (select gs::date as ini
            from generate_series(v_ini::timestamp, v_mes::timestamp, interval '1 month') gs) m
    left join lateral (
      select count(*) as pagos,
             sum(pm.monto_recibido) as recibido,
             sum(pm.valor_asociado) as entregado,
             sum(pm.descuento_cooperativa) as cooperativa
        from public.pagos_mes pm
       where pm.mes = m.ini
    ) x on true;

  return jsonb_build_object(
    'meses', v_meses,
    'operando', (select count(*)
                   from public.perfiles p
                   join public.procesos_ejecutivos pe on pe.asociado_id = p.id
                  where p.rol = 'asociado'::public.rol_usuario and p.activo
                    and pe.estado = 'operando'::public.estado_proceso_ejecutivo),
    'con_pago_mes', (select count(*)
                       from public.pagos_mes pm
                       join public.perfiles p on p.id = pm.asociado_id
                       join public.procesos_ejecutivos pe on pe.asociado_id = p.id
                      where pm.mes = v_mes and p.activo
                        and pe.estado = 'operando'::public.estado_proceso_ejecutivo),
    'por_entregar', (select jsonb_build_object('conteo', count(*), 'monto', coalesce(sum(pm.valor_asociado), 0))
                       from public.pagos_mes pm
                      where pm.fecha_entrega >= v_hoy)
  );
end;
$$;

revoke all on function public.admin_pagos_resumen(integer) from public, anon;
grant execute on function public.admin_pagos_resumen(integer) to authenticated;
