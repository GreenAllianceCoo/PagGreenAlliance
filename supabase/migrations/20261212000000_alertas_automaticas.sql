-- ============================================================
-- Alertas automáticas del admin (pedido de Sebas, 11-dic-2026).
--
-- Hasta hoy la bandeja «Alertas» solo recibía lo que pedía el asociado
-- (retiro anticipado, renovación) y la recuperación de acceso. Ahora también
-- avisa sola de:
--   1. afiliaciones pendientes con más de 2 días sin revisar;
--   2. solicitudes de crédito pendientes;
--   3. asociados en «Operando» sin pago del mes registrado, desde el día 18
--      (los pagos suelen llegar entre el 10 y el 15);
--   4. pagos del mes cuya fecha de entrega es hoy o ya pasó;
--   5. asociados a 60 días o menos de terminar el conteo de 36 meses;
--   6. cumpleaños de asociados en los próximos 7 días.
--
-- Las 1 y 2 se quitan solas al revisar la solicitud. Las 3 a 6 se quitan con
-- «Marcar atendida» (tabla alertas_auto_atendidas) o al resolverse (p. ej. al
-- registrar el pago).
--
--  a. perfiles.fecha_nacimiento + admin_fijar_fecha_nacimiento().
--  b. alertas_auto_atendidas + admin_atender_alerta_auto().
--  c. admin_alertas_automaticas(): calcula la lista en hora de Colombia.
--
-- Requiere 20261211000000_pagos_del_mes. Idempotente.
-- PENDIENTE de aplicar en producción.
-- ============================================================

-- ------------------------------------------------------------
-- a. Fecha de nacimiento (para los cumpleaños)
-- ------------------------------------------------------------
alter table public.perfiles
  add column if not exists fecha_nacimiento date;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'perfiles_fecha_nacimiento_chk') then
    alter table public.perfiles
      add constraint perfiles_fecha_nacimiento_chk check (fecha_nacimiento is null or fecha_nacimiento >= date '1930-01-01');
  end if;
end $$;

comment on column public.perfiles.fecha_nacimiento is
  'Fecha de nacimiento del asociado (opcional). Solo la escribe admin_fijar_fecha_nacimiento(). Se usa para la alerta de cumpleaños.';

-- perfiles se lee por columnas: el admin (RLS) y el propio asociado la pueden ver.
grant select (fecha_nacimiento) on public.perfiles to authenticated;

create or replace function public.admin_fijar_fecha_nacimiento(p_asociado_id uuid, p_fecha date)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_hoy date := (now() at time zone 'America/Bogota')::date;
  v_rol public.rol_usuario;
  v_eliminado timestamptz;
begin
  if not public.es_admin() then
    raise exception 'Solo un administrador puede guardar la fecha de nacimiento' using errcode = '42501';
  end if;
  select p.rol, p.eliminado_at into v_rol, v_eliminado from public.perfiles p where p.id = p_asociado_id;
  if not found or v_rol <> 'asociado'::public.rol_usuario or v_eliminado is not null then
    raise exception 'No encontramos al asociado' using errcode = '22023';
  end if;
  if p_fecha is not null and (p_fecha < date '1930-01-01' or p_fecha > (v_hoy - interval '16 years')::date) then
    raise exception 'La fecha de nacimiento no es válida' using errcode = '22023';
  end if;
  update public.perfiles p set fecha_nacimiento = p_fecha where p.id = p_asociado_id;
end;
$$;
revoke all on function public.admin_fijar_fecha_nacimiento(uuid, date) from public, anon;
grant execute on function public.admin_fijar_fecha_nacimiento(uuid, date) to authenticated;

-- ------------------------------------------------------------
-- b. Alertas automáticas ya atendidas
-- ------------------------------------------------------------
create table if not exists public.alertas_auto_atendidas (
  clave        text primary key,
  atendida_por uuid references public.perfiles (id) on delete set null,
  atendida_at  timestamptz not null default now(),
  constraint alertas_auto_atendidas_clave_chk check (
    clave ~ '^(sin_pago|entrega_pago|fin_conteo|cumpleanos):[0-9a-f-]{36}(:[0-9-]{4,10})?$'
  )
);

comment on table public.alertas_auto_atendidas is
  'Alertas automáticas (sin pago del mes, entrega de pago, fin del conteo, cumpleaños) que un admin marcó como atendidas. La clave identifica la alerta y su periodo. Solo se escribe con admin_atender_alerta_auto().';

create index if not exists ix_alertas_auto_atendidas_por on public.alertas_auto_atendidas (atendida_por);

alter table public.alertas_auto_atendidas enable row level security;
revoke all on public.alertas_auto_atendidas from public, anon, authenticated;
grant select on public.alertas_auto_atendidas to authenticated;

drop policy if exists alertas_auto_atendidas_select_admin on public.alertas_auto_atendidas;
create policy alertas_auto_atendidas_select_admin on public.alertas_auto_atendidas
  for select to authenticated using ((select public.es_admin()));

create or replace function public.admin_atender_alerta_auto(p_clave text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.es_admin() then
    raise exception 'Solo un administrador puede atender alertas' using errcode = '42501';
  end if;
  if p_clave is null or p_clave !~ '^(sin_pago|entrega_pago|fin_conteo|cumpleanos):[0-9a-f-]{36}(:[0-9-]{4,10})?$' then
    raise exception 'Alerta no válida' using errcode = '22023';
  end if;
  insert into public.alertas_auto_atendidas (clave, atendida_por)
  values (p_clave, auth.uid())
  on conflict (clave) do nothing;
end;
$$;
revoke all on function public.admin_atender_alerta_auto(text) from public, anon;
grant execute on function public.admin_atender_alerta_auto(text) to authenticated;

-- ------------------------------------------------------------
-- c. Lista de alertas automáticas (hora de Colombia)
-- ------------------------------------------------------------
create or replace function public.admin_alertas_automaticas()
returns table (
  tipo          text,
  clave         text,
  asociado_id   uuid,
  referencia_id uuid,
  nombre        text,
  telefono      text,
  fecha         date,
  monto         numeric
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_hoy date := (now() at time zone 'America/Bogota')::date;
  v_mes date := date_trunc('month', (now() at time zone 'America/Bogota'))::date;
begin
  if not public.es_admin() then
    raise exception 'Solo un administrador puede ver las alertas' using errcode = '42501';
  end if;

  return query
  with asociados as (
    select p.id, p.nombre_completo, p.telefono, p.fecha_nacimiento
      from public.perfiles p
     where p.rol = 'asociado'::public.rol_usuario
       and p.activo
       and p.eliminado_at is null
  ),
  todas as (
    -- 1. Afiliaciones con más de 2 días sin revisar.
    select 'afiliacion_pendiente'::text as tipo,
           ('afiliacion_pendiente:' || s.id)::text as clave,
           null::uuid as asociado_id,
           s.id as referencia_id,
           s.nombre::text as nombre,
           s.celular::text as telefono,
           (s.created_at at time zone 'America/Bogota')::date as fecha,
           null::numeric as monto
      from public.solicitudes_afiliacion s
     where s.estado = 'pendiente'::public.estado_afiliacion
       and s.created_at < now() - interval '2 days'

    union all
    -- 2. Créditos pendientes de respuesta.
    select 'credito_pendiente', 'credito_pendiente:' || c.id, a.id, c.id,
           a.nombre_completo, a.telefono,
           (c.fecha_solicitud at time zone 'America/Bogota')::date, c.monto_solicitado
      from public.solicitudes_credito c
      join asociados a on a.id = c.asociado_id
     where c.estado = 'pendiente'::public.estado_solicitud

    union all
    -- 3. Desde el día 18: en «Operando» desde antes de este mes y sin pago de este mes.
    select 'sin_pago', 'sin_pago:' || a.id || ':' || to_char(v_mes, 'YYYY-MM'), a.id, null::uuid,
           a.nombre_completo, a.telefono, v_mes, null::numeric
      from asociados a
      join public.procesos_ejecutivos pe on pe.asociado_id = a.id
     where extract(day from v_hoy) >= 18
       and pe.estado = 'operando'::public.estado_proceso_ejecutivo
       and pe.fecha_inicio_embargo < v_mes
       and not exists (select 1 from public.pagos_mes pm where pm.asociado_id = a.id and pm.mes = v_mes)

    union all
    -- 4. Pagos para entregar hoy o ya vencidos (últimos 30 días).
    select 'entrega_pago', 'entrega_pago:' || pm.id, a.id, pm.id,
           a.nombre_completo, a.telefono, pm.fecha_entrega, pm.valor_asociado
      from public.pagos_mes pm
      join asociados a on a.id = pm.asociado_id
     where pm.fecha_entrega <= v_hoy
       and pm.fecha_entrega >= v_hoy - 30

    union all
    -- 5. Conteo de 36 meses que termina en 60 días o menos.
    select 'fin_conteo', 'fin_conteo:' || a.id || ':' || to_char(f.fin, 'YYYY-MM-DD'), a.id, null::uuid,
           a.nombre_completo, a.telefono, f.fin, null::numeric
      from asociados a
      join public.procesos_ejecutivos pe on pe.asociado_id = a.id
      cross join lateral (select (pe.fecha_inicio_embargo + interval '36 months')::date as fin) f
     where pe.estado = 'operando'::public.estado_proceso_ejecutivo
       and pe.fecha_inicio_embargo is not null
       and f.fin between v_hoy and v_hoy + 60

    union all
    -- 6. Cumpleaños en los próximos 7 días (el 29 de febrero cae el 28 en años no bisiestos).
    select 'cumpleanos', 'cumpleanos:' || a.id || ':' || to_char(n.proximo, 'YYYY'), a.id, null::uuid,
           a.nombre_completo, a.telefono, n.proximo, null::numeric
      from asociados a
      cross join lateral (
        select (a.fecha_nacimiento
                + make_interval(years => (extract(year from v_hoy) - extract(year from a.fecha_nacimiento))::int))::date as este_anio
      ) e
      cross join lateral (
        select case when e.este_anio < v_hoy
                    then (a.fecha_nacimiento
                          + make_interval(years => (extract(year from v_hoy) - extract(year from a.fecha_nacimiento))::int + 1))::date
                    else e.este_anio end as proximo
      ) n
     where a.fecha_nacimiento is not null
       and n.proximo <= v_hoy + 6
  )
  select t.tipo, t.clave, t.asociado_id, t.referencia_id, t.nombre, t.telefono, t.fecha, t.monto
    from todas t
   where not exists (select 1 from public.alertas_auto_atendidas x where x.clave = t.clave)
   order by t.fecha, t.nombre
   limit 300;
end;
$$;
revoke all on function public.admin_alertas_automaticas() from public, anon;
grant execute on function public.admin_alertas_automaticas() to authenticated;

comment on function public.admin_alertas_automaticas() is
  'Alertas que el sistema calcula solo (afiliaciones y créditos pendientes, sin pago del mes desde el día 18, pagos por entregar, fin del conteo de 36 meses, cumpleaños). Solo admin. Excluye las marcadas en alertas_auto_atendidas.';
