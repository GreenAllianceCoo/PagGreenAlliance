-- ============================================================
-- Exportar listas del admin a Excel y CSV (plan aprobado por Sebas el
-- 4-dic-2026, función 2). Cada descarga queda en el registro de cambios
-- (registro_cambios, migración 20261204200000): quién bajó qué lista, en qué
-- formato, con qué filtros y cuántas filas.
--
--  1. registro_cambios.operacion acepta 'export'.
--  2. admin_registrar_exportacion(): la llama el servidor ANTES de entregar el
--     archivo; si falla, no hay descarga. Solo admin. No guarda datos de las
--     filas, solo la lista, el formato, los filtros y el número de filas.
--
-- Requiere 20261204200000_registro_cambios. Idempotente.
-- PENDIENTE de aplicar en producción.
-- ============================================================

alter table public.registro_cambios drop constraint if exists registro_cambios_operacion_check;
alter table public.registro_cambios
  add constraint registro_cambios_operacion_check
  check (operacion in ('insert', 'update', 'delete', 'export'));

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
  if p_lista is null or p_lista not in ('asociados', 'creditos', 'afiliaciones', 'referidos') then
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
comment on function public.admin_registrar_exportacion(text, text, integer, jsonb) is
  'Solo admin. Deja en registro_cambios cada descarga de una lista del admin (lista, formato, filtros y número de filas, sin datos de las filas).';
