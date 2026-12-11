-- ============================================================
-- Pago del mes solo para asociados con el proceso ejecutivo en «Operando»
-- (pedido de Sebas, 11-dic-2026).
--
--  1. sellar_pago_mes(): un pago NUEVO solo se registra si el proceso del
--     asociado está en «operando». Corregir o borrar un pago ya hecho sigue
--     permitido (para arreglar errores).
--  2. mis_pagos_mes(): el asociado solo ve sus pagos si su proceso está en
--     «operando» o «terminado» (antes de operando no ve el cuadro).
--
-- Requiere 20261211000000_pagos_del_mes. Idempotente.
-- PENDIENTE de aplicar en producción.
-- ============================================================

create or replace function public.sellar_pago_mes()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rol text;
  v_eliminado timestamptz;
  v_estado public.estado_proceso_ejecutivo;
begin
  if tg_op = 'INSERT' then
    select p.rol::text, p.eliminado_at into v_rol, v_eliminado
      from public.perfiles p where p.id = new.asociado_id;
    if v_rol is distinct from 'asociado' or v_eliminado is not null then
      raise exception 'El pago debe ser para un asociado' using errcode = '22023';
    end if;
    select pe.estado into v_estado
      from public.procesos_ejecutivos pe where pe.asociado_id = new.asociado_id;
    if v_estado is distinct from 'operando'::public.estado_proceso_ejecutivo then
      raise exception 'Solo se registran pagos de asociados con el proceso en Operando' using errcode = '22023';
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

create or replace function public.mis_pagos_mes()
returns table (mes date, valor_asociado numeric, fecha_entrega date)
language sql
stable
security definer
set search_path = ''
as $$
  select p.mes, p.valor_asociado, p.fecha_entrega
    from public.pagos_mes p
    join public.procesos_ejecutivos pe on pe.asociado_id = p.asociado_id
   where p.asociado_id = auth.uid()
     and pe.estado >= 'operando'::public.estado_proceso_ejecutivo
   order by p.mes desc
   limit 12;
$$;
revoke all on function public.mis_pagos_mes() from public, anon;
grant execute on function public.mis_pagos_mes() to authenticated;
comment on function public.mis_pagos_mes() is
  'El asociado ve lo que recibe y la fecha de entrega de sus últimos 12 pagos del mes, solo si su proceso está en operando o terminado. Nunca el valor del desprendible ni los descuentos.';
