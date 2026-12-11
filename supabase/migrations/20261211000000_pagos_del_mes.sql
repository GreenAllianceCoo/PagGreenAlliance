-- ============================================================
-- «Pago del mes» de cada asociado (pedido de Sebas, 11-dic-2026).
--
-- Cada mes el admin registra lo que se recibe por el desprendible de cada
-- asociado. De ese valor se descuentan $ 120.000 del banco y, de lo que
-- queda, el 30 % de la cooperativa. Lo que sobra es lo que recibe el
-- asociado, y le llega 3 días hábiles después del aviso (sin fines de semana
-- ni festivos de Colombia; la fecha la calcula el servidor, lib/pagosMes.ts).
--
--  1. pagos_mes: un pago por asociado y mes. Guarda los parámetros del
--     cálculo de ESE pago (banco y porcentaje) para que un cambio futuro de
--     tarifas no reescriba los pagos viejos; los descuentos y el valor del
--     asociado son columnas generadas (mismo redondeo que lib/pagosMes.ts).
--  2. Solo el admin lee, registra, corrige y borra (RLS). El secretario no.
--  3. Disparador: quién y cuándo los pone la base; la fecha de aviso es hoy
--     (Colombia); una corrección solo puede cambiar el valor recibido y la
--     nota (asociado, mes y fechas no se tocan).
--  4. Cada alta, corrección y borrado queda en el registro de cambios
--     (registrar_cambio(), migración 20261204200000).
--  5. mis_pagos_mes(): el asociado ve SOLO lo que recibe y la fecha de
--     entrega de sus últimos 12 meses (nunca el valor del desprendible ni
--     los descuentos).
--  6. admin_registrar_exportacion() acepta la lista 'pagos' (Excel del mes).
--
-- Requiere 20261204200000_registro_cambios y 20261205200000_registro_exportaciones.
-- Idempotente. PENDIENTE de aplicar en producción.
-- ============================================================

create table if not exists public.pagos_mes (
  id                     uuid primary key default gen_random_uuid(),
  asociado_id            uuid not null references public.perfiles (id),
  -- Primer día del mes del desprendible (2026-12-01 = diciembre de 2026).
  mes                    date not null,
  monto_recibido         numeric(14, 0) not null,
  descuento_banco        numeric(14, 0) not null default 120000,
  porcentaje_cooperativa numeric(5, 2)  not null default 30,
  valor_asociado         numeric(14, 0) generated always as (
    round((monto_recibido - descuento_banco) * (100 - porcentaje_cooperativa) / 100.0)
  ) stored,
  descuento_cooperativa  numeric(14, 0) generated always as (
    (monto_recibido - descuento_banco)
    - round((monto_recibido - descuento_banco) * (100 - porcentaje_cooperativa) / 100.0)
  ) stored,
  fecha_aviso            date not null,
  fecha_entrega          date not null,
  nota                   text,
  registrado_por         uuid references public.perfiles (id),
  created_at             timestamptz not null default now(),
  actualizado_por        uuid references public.perfiles (id),
  actualizado_at         timestamptz,
  constraint pagos_mes_unico unique (asociado_id, mes),
  constraint pagos_mes_mes_chk check (extract(day from mes) = 1),
  constraint pagos_mes_parametros_chk check (descuento_banco >= 0 and porcentaje_cooperativa between 0 and 100),
  constraint pagos_mes_monto_chk check (monto_recibido > descuento_banco and monto_recibido <= 100000000),
  -- 3 días hábiles: mínimo 3 días de calendario, máximo 14 (Semana Santa + puentes).
  constraint pagos_mes_entrega_chk check (fecha_entrega between fecha_aviso + 3 and fecha_aviso + 14),
  constraint pagos_mes_nota_chk check (nota is null or char_length(nota) <= 300)
);

comment on table public.pagos_mes is
  'Pago del mes de cada asociado: valor recibido por el desprendible, descuento del banco y de la cooperativa, valor para el asociado y fecha de entrega (3 días hábiles tras el aviso). Solo el admin la lee y la escribe; el asociado ve lo suyo por mis_pagos_mes().';
comment on column public.pagos_mes.valor_asociado is
  'round((monto_recibido - descuento_banco) * (100 - porcentaje_cooperativa) / 100). Igual que calcularPagoMes() en lib/pagosMes.ts.';

create index if not exists ix_pagos_mes_mes on public.pagos_mes (mes desc);
create index if not exists ix_pagos_mes_registrado_por on public.pagos_mes (registrado_por);
create index if not exists ix_pagos_mes_actualizado_por on public.pagos_mes (actualizado_por);

alter table public.pagos_mes enable row level security;
revoke all on public.pagos_mes from public, anon, authenticated;
grant select, insert, update, delete on public.pagos_mes to authenticated;

drop policy if exists pagos_mes_select_admin on public.pagos_mes;
create policy pagos_mes_select_admin on public.pagos_mes
  for select to authenticated using ((select public.es_admin()));

drop policy if exists pagos_mes_insert_admin on public.pagos_mes;
create policy pagos_mes_insert_admin on public.pagos_mes
  for insert to authenticated with check ((select public.es_admin()));

drop policy if exists pagos_mes_update_admin on public.pagos_mes;
create policy pagos_mes_update_admin on public.pagos_mes
  for update to authenticated using ((select public.es_admin())) with check ((select public.es_admin()));

drop policy if exists pagos_mes_delete_admin on public.pagos_mes;
create policy pagos_mes_delete_admin on public.pagos_mes
  for delete to authenticated using ((select public.es_admin()));

-- ------------------------------------------------------------
-- Reglas que no dependen de la app.
-- ------------------------------------------------------------
create or replace function public.sellar_pago_mes()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rol text;
  v_eliminado timestamptz;
begin
  if tg_op = 'INSERT' then
    select p.rol::text, p.eliminado_at into v_rol, v_eliminado
      from public.perfiles p where p.id = new.asociado_id;
    if v_rol is distinct from 'asociado' or v_eliminado is not null then
      raise exception 'El pago debe ser para un asociado' using errcode = '22023';
    end if;
    -- Tarifas vigentes: no las elige quien registra.
    new.descuento_banco        := 120000;
    new.porcentaje_cooperativa := 30;
    -- El aviso es hoy (Colombia); quién y cuándo, siempre de la base.
    new.fecha_aviso     := (now() at time zone 'America/Bogota')::date;
    new.registrado_por  := auth.uid();
    new.created_at      := now();
    new.actualizado_por := null;
    new.actualizado_at  := null;
    return new;
  end if;

  -- Corrección: solo el valor recibido y la nota.
  if new.asociado_id is distinct from old.asociado_id
     or new.mes is distinct from old.mes
     or new.descuento_banco is distinct from old.descuento_banco
     or new.porcentaje_cooperativa is distinct from old.porcentaje_cooperativa
     or new.fecha_aviso is distinct from old.fecha_aviso
     or new.fecha_entrega is distinct from old.fecha_entrega
     or new.registrado_por is distinct from old.registrado_por
     or new.created_at is distinct from old.created_at then
    raise exception 'Solo se puede corregir el valor recibido y la nota' using errcode = '42501';
  end if;
  new.actualizado_por := auth.uid();
  new.actualizado_at  := now();
  return new;
end;
$$;
revoke all on function public.sellar_pago_mes() from public, anon, authenticated;

drop trigger if exists tr_sellar_pago_mes on public.pagos_mes;
create trigger tr_sellar_pago_mes
  before insert or update on public.pagos_mes
  for each row execute function public.sellar_pago_mes();

-- Registro de cambios: llave «asociado · mes», etiqueta = mes.
drop trigger if exists tr_registro_pagos_mes on public.pagos_mes;
create trigger tr_registro_pagos_mes
  after insert or update or delete on public.pagos_mes
  for each row execute function public.registrar_cambio(
    'asociado_id,mes', 'id,created_at,registrado_por,actualizado_por,actualizado_at', 'mes'
  );

-- ------------------------------------------------------------
-- Lo que ve el asociado: solo lo que recibe y cuándo.
-- ------------------------------------------------------------
create or replace function public.mis_pagos_mes()
returns table (mes date, valor_asociado numeric, fecha_entrega date)
language sql
stable
security definer
set search_path = ''
as $$
  select p.mes, p.valor_asociado, p.fecha_entrega
    from public.pagos_mes p
   where p.asociado_id = auth.uid()
   order by p.mes desc
   limit 12;
$$;
revoke all on function public.mis_pagos_mes() from public, anon;
grant execute on function public.mis_pagos_mes() to authenticated;
comment on function public.mis_pagos_mes() is
  'El asociado ve lo que recibe y la fecha de entrega de sus últimos 12 pagos del mes. Nunca el valor del desprendible ni los descuentos.';

-- ------------------------------------------------------------
-- Excel de pagos del mes: la descarga también queda registrada.
-- ------------------------------------------------------------
create or replace function public.admin_registrar_exportacion(
  p_lista   text,
  p_formato text,
  p_filas   integer,
  p_filtros jsonb default '{}'::jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_nombre text;
begin
  if not (select public.es_admin()) then
    raise exception 'Solo un administrador puede exportar listas' using errcode = '42501';
  end if;
  if p_lista is null or p_lista not in ('asociados', 'creditos', 'afiliaciones', 'referidos', 'pagos') then
    raise exception 'Lista no válida' using errcode = '22023';
  end if;
  if p_formato is null or p_formato not in ('xlsx', 'csv') then
    raise exception 'Formato no válido' using errcode = '22023';
  end if;
  if p_filas is null or p_filas < 0 then
    raise exception 'Número de filas no válido' using errcode = '22023';
  end if;
  if p_filtros is not null and (jsonb_typeof(p_filtros) <> 'object' or length(p_filtros::text) > 500) then
    raise exception 'Filtros no válidos' using errcode = '22023';
  end if;

  select p.nombre_completo into v_nombre from public.perfiles p where p.id = auth.uid();

  insert into public.registro_cambios (tabla, registro_id, etiqueta, operacion, actor_id, actor_nombre, antes, despues)
  values (
    'exportaciones',
    p_lista,
    p_formato,
    'export',
    auth.uid(),
    left(v_nombre, 200),
    null,
    jsonb_build_object('filas', p_filas, 'filtros', coalesce(p_filtros, '{}'::jsonb))
  );
end;
$$;
revoke all on function public.admin_registrar_exportacion(text, text, integer, jsonb) from public, anon;
grant execute on function public.admin_registrar_exportacion(text, text, integer, jsonb) to authenticated;
