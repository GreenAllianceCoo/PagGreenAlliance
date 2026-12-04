-- ============================================================
-- Registro de cambios más completo (plan aprobado por Sebas el 4-dic-2026,
-- función 1). Las tablas de configuración que no tenían historial propio
-- ahora dejan huella de quién cambió qué, cuándo, el valor anterior y el nuevo.
--
--  1. registro_cambios: una fila por cada alta, cambio o borrado. En un
--     cambio guarda SOLO las columnas que cambiaron (antes y después). Solo la
--     escribe el disparador (security definer); solo la lee un admin; nadie
--     la puede editar ni borrar (ni siquiera service_role: disparador propio).
--  2. registrar_cambio(): disparador genérico (en vez de supa_audit, que está
--     archivado). Argumentos: columnas de la llave, columnas que no se
--     registran (marcas de tiempo, orden) y la columna que da el nombre.
--  3. Disparadores en: convenios, grados_credito (topes y tasas), grados
--     (catálogo), configuracion_plataforma, configuracion_referidos,
--     convenio_cuentas, avisos_asociados (solo avisos generales, no los
--     personales) y codigos_referido (solo cuando se cambia un código).
--  4. admin_registro_cambios(): la página del admin (/admin/registro), con
--     filtros por sección, persona y fechas, paginada.
--
-- Tablas que ya tenían historial propio y NO se tocan: afiliaciones,
-- créditos, proceso ejecutivo, asesor, rol, estado, datos del perfil,
-- fotos, bonos de referido, publicaciones de convenio y pagos de comisión.
-- Idempotente. PENDIENTE de aplicar en producción.
-- ============================================================

create table if not exists public.registro_cambios (
  id          bigint generated always as identity primary key,
  tabla       text not null check (char_length(tabla) <= 63),
  registro_id text not null check (char_length(registro_id) <= 200),
  etiqueta    text check (etiqueta is null or char_length(etiqueta) <= 200),
  operacion   text not null check (operacion in ('insert', 'update', 'delete')),
  -- Sin llave foránea: el registro no se toca aunque luego se borre la persona.
  actor_id    uuid,
  actor_nombre text check (actor_nombre is null or char_length(actor_nombre) <= 200),
  antes       jsonb,
  despues     jsonb,
  created_at  timestamptz not null default now()
);
comment on table public.registro_cambios is
  'Quién cambió qué en las tablas de configuración (convenios, topes y tasas, grados, plataforma, referidos, cuentas de convenio, avisos generales), con el valor anterior y el nuevo. Solo la escribe el disparador registrar_cambio(); solo la lee un admin; no se edita ni se borra.';

create index if not exists registro_cambios_created_idx on public.registro_cambios (created_at desc);
create index if not exists registro_cambios_tabla_idx on public.registro_cambios (tabla, created_at desc);
create index if not exists registro_cambios_actor_idx on public.registro_cambios (actor_id, created_at desc);

alter table public.registro_cambios enable row level security;
revoke all on table public.registro_cambios from public, anon, authenticated;
grant select on table public.registro_cambios to authenticated;

drop policy if exists registro_cambios_select_admin on public.registro_cambios;
create policy registro_cambios_select_admin on public.registro_cambios
  for select to authenticated
  using ((select public.es_admin()));

-- El registro no se corrige ni se borra: ni la app, ni service_role.
create or replace function public.registro_cambios_inmutable()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'El registro de cambios no se puede editar ni borrar' using errcode = '42501';
end;
$$;
revoke all on function public.registro_cambios_inmutable() from public, anon, authenticated;

drop trigger if exists tr_registro_cambios_inmutable on public.registro_cambios;
create trigger tr_registro_cambios_inmutable
  before update or delete on public.registro_cambios
  for each row execute function public.registro_cambios_inmutable();

drop trigger if exists tr_registro_cambios_sin_truncate on public.registro_cambios;
create trigger tr_registro_cambios_sin_truncate
  before truncate on public.registro_cambios
  for each statement execute function public.registro_cambios_inmutable();

-- ------------------------------------------------------------
-- Disparador genérico.
--   TG_ARGV[0] = columnas de la llave, separadas por coma ('id' o 'grado,porcentaje')
--   TG_ARGV[1] = columnas que no se registran, separadas por coma ('' = ninguna)
--   TG_ARGV[2] = columna con el nombre legible ('' = ninguna)
-- ------------------------------------------------------------
create or replace function public.registrar_cambio()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_llaves   text[] := string_to_array(tg_argv[0], ',');
  v_ignorar  text[] := coalesce(string_to_array(nullif(tg_argv[1], ''), ','), '{}'::text[]);
  v_nombre   text   := nullif(tg_argv[2], '');
  v_viejo    jsonb;
  v_nuevo    jsonb;
  v_antes    jsonb;
  v_despues  jsonb;
  v_fila     jsonb;
  v_id       text;
  v_actor    uuid;
  v_actor_nombre text;
begin
  if tg_op in ('UPDATE', 'DELETE') then
    v_viejo := to_jsonb(old) - v_ignorar;
  end if;
  if tg_op in ('INSERT', 'UPDATE') then
    v_nuevo := to_jsonb(new) - v_ignorar;
  end if;

  if tg_op = 'UPDATE' then
    -- Solo lo que cambió.
    select coalesce(jsonb_object_agg(n.key, v_viejo -> n.key), '{}'::jsonb),
           coalesce(jsonb_object_agg(n.key, n.value), '{}'::jsonb)
      into v_antes, v_despues
      from jsonb_each(v_nuevo) n
     where (v_viejo -> n.key) is distinct from n.value;
    if v_despues = '{}'::jsonb then
      return null; -- Nada que registrar (solo cambiaron columnas ignoradas).
    end if;
  else
    v_antes := v_viejo;
    v_despues := v_nuevo;
  end if;

  v_fila := coalesce(v_nuevo, v_viejo);
  select string_agg(coalesce(v_fila ->> k, ''), ' · ' order by o)
    into v_id
    from unnest(v_llaves) with ordinality as t(k, o);

  -- auth.uid() es null cuando escribe el servidor con service_role o una migración: «Sistema».
  select p.id, p.nombre_completo into v_actor, v_actor_nombre
    from public.perfiles p where p.id = auth.uid();

  insert into public.registro_cambios (tabla, registro_id, etiqueta, operacion, actor_id, actor_nombre, antes, despues)
  values (
    tg_table_name,
    left(coalesce(v_id, ''), 200),
    case when v_nombre is null then null else left(coalesce(v_nuevo, v_viejo) ->> v_nombre, 200) end,
    lower(tg_op),
    v_actor,
    left(v_actor_nombre, 200),
    v_antes,
    v_despues
  );
  return null;
end;
$$;
revoke all on function public.registrar_cambio() from public, anon, authenticated;
comment on function public.registrar_cambio() is
  'Disparador genérico de registro_cambios. Args: llave(s), columnas ignoradas, columna con el nombre legible.';

-- ------------------------------------------------------------
-- Tablas que se registran.
-- ------------------------------------------------------------
-- Convenios: «orden» se ignora (arrastrar para reordenar cambia muchas filas a la vez).
drop trigger if exists tr_registro_convenios on public.convenios;
create trigger tr_registro_convenios
  after insert or update or delete on public.convenios
  for each row execute function public.registrar_cambio('id', 'creado_en,actualizado_en,orden', 'nombre_empresa');

-- Topes y tasas de crédito por grado y porcentaje.
drop trigger if exists tr_registro_grados_credito on public.grados_credito;
create trigger tr_registro_grados_credito
  after insert or update or delete on public.grados_credito
  for each row execute function public.registrar_cambio('grado,porcentaje', '', '');

-- Catálogo de grados.
drop trigger if exists tr_registro_grados on public.grados;
create trigger tr_registro_grados
  after insert or update or delete on public.grados
  for each row execute function public.registrar_cambio('codigo', '', 'nombre');

-- Pausa de la plataforma (fila única).
drop trigger if exists tr_registro_configuracion_plataforma on public.configuracion_plataforma;
create trigger tr_registro_configuracion_plataforma
  after insert or update or delete on public.configuracion_plataforma
  for each row execute function public.registrar_cambio('id', 'actualizado_por,actualizado_at', '');

-- Programa de referidos (fila única).
drop trigger if exists tr_registro_configuracion_referidos on public.configuracion_referidos;
create trigger tr_registro_configuracion_referidos
  after insert or update or delete on public.configuracion_referidos
  for each row execute function public.registrar_cambio('id', 'actualizado_por,actualizado_at', '');

-- Cuentas de acceso de los convenios.
drop trigger if exists tr_registro_convenio_cuentas on public.convenio_cuentas;
create trigger tr_registro_convenio_cuentas
  after insert or update or delete on public.convenio_cuentas
  for each row execute function public.registrar_cambio('convenio_id', 'creada_en,actualizada_en', 'correo_acceso');

-- Avisos generales (los personales, con destinatario, los crea el sistema y ya
-- quedan en el historial de cambios del asociado).
drop trigger if exists tr_registro_avisos_ins on public.avisos_asociados;
create trigger tr_registro_avisos_ins
  after insert on public.avisos_asociados
  for each row when (new.destinatario_id is null)
  execute function public.registrar_cambio('id', 'created_at', 'titulo');
drop trigger if exists tr_registro_avisos_upd on public.avisos_asociados;
create trigger tr_registro_avisos_upd
  after update on public.avisos_asociados
  for each row when (old.destinatario_id is null or new.destinatario_id is null)
  execute function public.registrar_cambio('id', 'created_at', 'titulo');
drop trigger if exists tr_registro_avisos_del on public.avisos_asociados;
create trigger tr_registro_avisos_del
  after delete on public.avisos_asociados
  for each row when (old.destinatario_id is null)
  execute function public.registrar_cambio('id', 'created_at', 'titulo');

-- Códigos de referido: solo cuando se cambia uno (crear el código de cada
-- asociado al afiliarse no es un cambio de configuración).
drop trigger if exists tr_registro_codigos_referido on public.codigos_referido;
create trigger tr_registro_codigos_referido
  after update on public.codigos_referido
  for each row execute function public.registrar_cambio('asociado_id', 'created_at,personalizado_at', 'codigo');

-- ------------------------------------------------------------
-- Página del admin.
-- ------------------------------------------------------------
create or replace function public.admin_registro_cambios(
  p_tabla  text default null,
  p_actor  uuid default null,
  p_desde  date default null,
  p_hasta  date default null,
  p_limite integer default 25,
  p_pagina integer default 1
)
returns table (
  id           bigint,
  cuando       timestamptz,
  tabla        text,
  registro_id  text,
  etiqueta     text,
  operacion    text,
  actor_id     uuid,
  actor_nombre text,
  actor_rol    text,
  antes        jsonb,
  despues      jsonb,
  total        bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_limite integer := least(greatest(coalesce(p_limite, 25), 1), 100);
  v_pagina integer := greatest(coalesce(p_pagina, 1), 1);
begin
  if not (select public.es_admin()) then
    raise exception 'Solo un administrador puede ver el registro de cambios' using errcode = '42501';
  end if;

  return query
  select r.id, r.created_at, r.tabla, r.registro_id, r.etiqueta, r.operacion, r.actor_id,
         coalesce(p.nombre_completo::text, r.actor_nombre), p.rol::text, r.antes, r.despues,
         count(*) over ()
    from public.registro_cambios r
    left join public.perfiles p on p.id = r.actor_id
   where (p_tabla is null or r.tabla = p_tabla)
     and (p_actor is null or r.actor_id = p_actor)
     and (p_desde is null or (r.created_at at time zone 'America/Bogota')::date >= p_desde)
     and (p_hasta is null or (r.created_at at time zone 'America/Bogota')::date <= p_hasta)
   order by r.created_at desc, r.id desc
   limit v_limite offset (v_pagina - 1) * v_limite;
end;
$$;
revoke all on function public.admin_registro_cambios(text, uuid, date, date, integer, integer) from public, anon;
grant execute on function public.admin_registro_cambios(text, uuid, date, date, integer, integer) to authenticated;
comment on function public.admin_registro_cambios(text, uuid, date, date, integer, integer) is
  'Solo admin. Registro de cambios de configuración (antes y después), más reciente primero, filtrable por tabla, persona y fechas y paginado.';
