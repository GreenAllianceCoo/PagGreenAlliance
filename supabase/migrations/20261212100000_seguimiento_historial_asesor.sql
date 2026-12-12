-- ============================================================
-- P3 · P6 · P7 (documento de mejoras, pedido de Sebas 2026-12-11)
--
-- P3  Código de seguimiento de la solicitud de afiliación.
--     El servidor (service role) lo guarda al recibir la solicitud y la
--     persona lo usa, junto con su cédula, en /afiliacion/estado. Nadie
--     consulta el estado solo con la cédula (S-06: no delatar quién pidió).
--     La consulta la hace el servidor con service role y límite por IP;
--     por eso aquí no hay RPC pública.
--
-- P6  mi_historial_proceso(): fecha en que el proceso del asociado que
--     llama llegó a cada etapa (para la línea de tiempo de /cuenta/perfil).
--     Sin admin_id ni asesor_id: solo etapa y fecha.
--
-- P7  asesor_tendencia_meses(p_meses): mes a mes, SOLO de la cartera del
--     asesor que llama: afiliaciones recibidas, cuántas se aprobaron,
--     clientes que pasaron a «operando» y créditos desembolsados.
--     Sin nombres ni datos personales.
--
-- Solo agrega una columna, un índice, un trigger y funciones. No cambia
-- datos existentes. Se puede correr más de una vez.
-- ============================================================

-- ------------------------------------------------------------
-- P3 · código de seguimiento
-- ------------------------------------------------------------
alter table public.solicitudes_afiliacion
  add column if not exists codigo_seguimiento text;

comment on column public.solicitudes_afiliacion.codigo_seguimiento is
  'P3: código que ve el solicitante al enviar (GA-XXXX-XXXX). Con la cédula consulta el estado en /afiliacion/estado. No cambia nunca.';

create unique index if not exists ux_afiliacion_codigo_seguimiento
  on public.solicitudes_afiliacion (codigo_seguimiento)
  where codigo_seguimiento is not null;

create or replace function public.proteger_codigo_seguimiento()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.codigo_seguimiento is distinct from old.codigo_seguimiento then
    raise exception 'El código de seguimiento no se puede cambiar';
  end if;
  return new;
end;
$$;
revoke all on function public.proteger_codigo_seguimiento() from public, anon, authenticated;

drop trigger if exists tr_proteger_codigo_seguimiento on public.solicitudes_afiliacion;
create trigger tr_proteger_codigo_seguimiento
  before update of codigo_seguimiento on public.solicitudes_afiliacion
  for each row execute function public.proteger_codigo_seguimiento();

-- ------------------------------------------------------------
-- P6 · historial del proceso del asociado que llama
-- ------------------------------------------------------------
create or replace function public.mi_historial_proceso()
returns table (estado text, fecha date)
language sql
stable
security definer
set search_path = ''
as $$
  -- Última vez que llegó a cada etapa (si el admin devolvió el proceso y
  -- volvió a avanzar, cuenta la fecha más reciente).
  select h.estado_nuevo::text as estado,
         (max(h.created_at) at time zone 'America/Bogota')::date as fecha
    from public.historial_proceso_ejecutivo h
   where h.asociado_id = (select auth.uid())
     and h.estado_nuevo is not null
   group by h.estado_nuevo;
$$;
revoke all on function public.mi_historial_proceso() from public, anon;
grant execute on function public.mi_historial_proceso() to authenticated;
comment on function public.mi_historial_proceso() is
  'P6: fecha (Bogotá) en que el proceso ejecutivo del asociado que llama llegó a cada etapa. Sin datos de quién lo cambió.';

-- ------------------------------------------------------------
-- P7 · tendencia mensual de la cartera del asesor que llama
-- ------------------------------------------------------------
create or replace function public.asesor_tendencia_meses(p_meses integer default 6)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid   uuid := (select auth.uid());
  v_meses integer := least(greatest(coalesce(p_meses, 6), 1), 12);
  v_mes0  date := date_trunc('month', (now() at time zone 'America/Bogota'))::date;
begin
  if v_uid is null or not coalesce(public.puede_atender(v_uid), false) then
    return null;
  end if;

  return (
    with meses as (
      select (v_mes0 - make_interval(months => g))::date as ini,
             (v_mes0 - make_interval(months => g - 1))::date as fin
        from generate_series(v_meses - 1, 0, -1) as g
    )
    select coalesce(jsonb_agg(jsonb_build_object(
      'mes', to_char(m.ini, 'YYYY-MM-DD'),
      'afiliaciones', (select count(*) from public.solicitudes_afiliacion a
                        where a.asesor_id = v_uid
                          and a.created_at >= (m.ini::timestamp at time zone 'America/Bogota')
                          and a.created_at <  (m.fin::timestamp at time zone 'America/Bogota')),
      'aprobadas', (select count(*) from public.solicitudes_afiliacion a
                     where a.asesor_id = v_uid
                       and a.estado = 'aprobada'::public.estado_afiliacion
                       and a.created_at >= (m.ini::timestamp at time zone 'America/Bogota')
                       and a.created_at <  (m.fin::timestamp at time zone 'America/Bogota')),
      'operando', (select count(distinct h.asociado_id) from public.historial_proceso_ejecutivo h
                    where h.asesor_id = v_uid
                      and h.estado_nuevo = 'operando'::public.estado_proceso_ejecutivo
                      and (h.estado_anterior is null
                           or h.estado_anterior < 'operando'::public.estado_proceso_ejecutivo)
                      and h.created_at >= (m.ini::timestamp at time zone 'America/Bogota')
                      and h.created_at <  (m.fin::timestamp at time zone 'America/Bogota')),
      'desembolsos', (select count(*) from public.solicitudes_credito s
                       join public.perfiles p on p.id = s.asociado_id
                      where p.asesor_id = v_uid
                        and s.fecha_desembolso >= m.ini and s.fecha_desembolso < m.fin)
    ) order by m.ini), '[]'::jsonb)
    from meses m
  );
end;
$$;
revoke all on function public.asesor_tendencia_meses(integer) from public, anon;
grant execute on function public.asesor_tendencia_meses(integer) to authenticated;
comment on function public.asesor_tendencia_meses(integer) is
  'P7: por mes (Bogotá), solo de la cartera del asesor que llama: afiliaciones, aprobadas, nuevos en operando y créditos desembolsados. null si no puede_atender() hoy.';
