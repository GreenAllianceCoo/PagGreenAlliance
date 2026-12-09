-- ============================================================
-- Gráficas de tendencia del Resumen del admin (función 3 del plan
-- aprobado el 2026-12-04).
--
-- admin_tendencias_resumen(p_meses) devuelve, para los últimos p_meses
-- meses calendario en hora de Bogotá (incluido el mes en curso), solo
-- conteos y sumas por mes. Sin datos personales. La ven admin y
-- secretario, igual que admin_metricas_dashboard().
--
-- Cada elemento del arreglo:
--   mes                  'AAAA-MM'
--   afiliaciones         solicitudes de afiliación recibidas (created_at)
--   nuevos_asociados     perfiles de asociado creados (created_at)
--   monto_solicitado     suma de créditos solicitados (fecha_solicitud)
--   monto_aprobado       suma de créditos aprobados (fecha_respuesta)
--   monto_desembolsado   suma de créditos desembolsados (fecha_desembolso)
-- ============================================================

create or replace function public.admin_tendencias_resumen(p_meses integer default 12)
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
  if p_meses is null or p_meses < 1 or p_meses > 24 then
    raise exception 'p_meses debe estar entre 1 y 24' using errcode = '22023';
  end if;

  v_ini := (date_trunc('month', now() at time zone 'America/Bogota')
            - make_interval(months => p_meses - 1))::date;

  with meses as (
    select gs::date as ini,
           (gs + interval '1 month')::date as fin,
           -- Límites como instante (timestamptz) en hora de Bogotá.
           (gs::timestamp at time zone 'America/Bogota') as ini_ts,
           ((gs + interval '1 month')::timestamp at time zone 'America/Bogota') as fin_ts
      from generate_series(v_ini::timestamp,
                           date_trunc('month', now() at time zone 'America/Bogota'),
                           interval '1 month') gs
  )
  select coalesce(jsonb_agg(jsonb_build_object(
           'mes', to_char(m.ini, 'YYYY-MM'),
           'afiliaciones', (select count(*) from public.solicitudes_afiliacion a
                             where a.created_at >= m.ini_ts and a.created_at < m.fin_ts),
           'nuevos_asociados', (select count(*) from public.perfiles p
                                 where p.rol = 'asociado'::public.rol_usuario
                                   and p.created_at >= m.ini_ts and p.created_at < m.fin_ts),
           'monto_solicitado', (select coalesce(sum(s.monto_solicitado), 0) from public.solicitudes_credito s
                                 where s.fecha_solicitud >= m.ini_ts and s.fecha_solicitud < m.fin_ts),
           'monto_aprobado', (select coalesce(sum(s.monto_solicitado), 0) from public.solicitudes_credito s
                               where s.estado = 'aprobado'::public.estado_solicitud
                                 and s.fecha_respuesta >= m.ini_ts and s.fecha_respuesta < m.fin_ts),
           'monto_desembolsado', (select coalesce(sum(s.monto_solicitado), 0) from public.solicitudes_credito s
                                   where s.fecha_desembolso >= m.ini and s.fecha_desembolso < m.fin)
         ) order by m.ini), '[]'::jsonb)
    into v_resultado
    from meses m;

  return v_resultado;
end;
$$;

revoke all on function public.admin_tendencias_resumen(integer) from public, anon;
grant execute on function public.admin_tendencias_resumen(integer) to authenticated;
