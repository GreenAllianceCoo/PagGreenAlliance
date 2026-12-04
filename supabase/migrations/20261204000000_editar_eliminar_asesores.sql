-- ============================================================
-- 2026-12-04 — Editar y eliminar asesores desde el admin + «Quiénes somos»
-- conectado a la base (pedido de Sebas).
-- PROPUESTA: NO APLICADA en producción. Sebas la aplica desde el SQL Editor.
-- Va después de 20261202000000_codigos_referido. Idempotente.
--
--  1. perfiles: datos públicos del equipo para /quienes-somos
--       * descripcion_publica  (texto corto, opcional)
--       * foto_publica_path    (ruta en el bucket PÚBLICO fotos-equipo)
--       * mostrar_en_quienes_somos (por defecto sí)
--       * retirado_at          (cuándo se eliminó del equipo)
--  2. Bucket público fotos-equipo (2 MB, JPG/PNG: los Mac antiguos no abren
--     WebP). Sin políticas: solo el servidor sube/borra con service role,
--     después de comprobar al admin. Leer es público (son fotos del equipo
--     que se muestran en la página).
--  3. admin_editar_asesor(): solo admin, nunca a sí mismo, sobre un asesor o
--     secretario no retirado. Cambia nombre, celular, descripción, foto y si
--     aparece en «Quiénes somos». Deja historial (historial_cambio_datos_perfil,
--     solo los nombres de los campos).
--  4. admin_eliminar_asesor(): «Eliminar» = retirar del equipo SIN borrar la
--     fila (sus pagos de comisión, historial y afiliaciones referidas quedan
--     ligados a ella y la contabilidad no se rompe). Pasa sus clientes a otra
--     persona que atienda (o los deja sin asesor), lo desactiva (pierde el acceso al panel), lo saca del
--     desplegable de /afiliacion y de «Quiénes somos». Motivo obligatorio;
--     queda en retiros_equipo. Los administradores no se eliminan aquí.
--     Una afiliación pendiente que lo había elegido se aprueba igual: la
--     aprobación ya la deja sin asesor si el elegido no puede atender
--     (app/admin/afiliaciones/actions.ts) y el admin le asigna uno.
--  5. obtener_equipo_publico(): asesores activos, no retirados y visibles,
--     con nombre, descripción y foto. Solo service_role (lo lee el servidor
--     de /quienes-somos, que no tiene sesión).
-- ============================================================

-- ------------------------------------------------------------
-- 1. Columnas nuevas en perfiles
-- ------------------------------------------------------------
alter table public.perfiles
  add column if not exists descripcion_publica text,
  add column if not exists foto_publica_path text,
  add column if not exists mostrar_en_quienes_somos boolean not null default true,
  add column if not exists retirado_at timestamptz;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'perfiles_descripcion_publica_chk') then
    alter table public.perfiles
      add constraint perfiles_descripcion_publica_chk
      check (descripcion_publica is null or char_length(descripcion_publica) <= 400);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'perfiles_foto_publica_path_chk') then
    alter table public.perfiles
      add constraint perfiles_foto_publica_path_chk
      check (foto_publica_path is null or foto_publica_path ~ '^[0-9a-f-]{36}/[0-9a-z-]{8,40}\.(jpg|png)$');
  end if;
end $$;

comment on column public.perfiles.descripcion_publica is
  'Texto corto (máx. 400) que se muestra en /quienes-somos. Solo lo cambia admin_editar_asesor.';
comment on column public.perfiles.foto_publica_path is
  'Foto del integrante del equipo en el bucket público fotos-equipo («<perfil_id>/<nombre>.jpg|png»).';
comment on column public.perfiles.mostrar_en_quienes_somos is
  'Si el asesor aparece en «Embajadores» de /quienes-somos.';
comment on column public.perfiles.retirado_at is
  'Cuándo se eliminó (retiró) del equipo con admin_eliminar_asesor. La fila se queda por la contabilidad.';

grant select (descripcion_publica, foto_publica_path, mostrar_en_quienes_somos, retirado_at)
  on public.perfiles to authenticated;

-- Nadie cambia estas columnas con la API directa: solo por las RPC de abajo.
create or replace function public.proteger_campos_equipo()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is not null
     and coalesce(current_setting('ga.editar_equipo', true), '') <> 'si'
     and (new.descripcion_publica, new.foto_publica_path, new.mostrar_en_quienes_somos, new.retirado_at)
         is distinct from
         (old.descripcion_publica, old.foto_publica_path, old.mostrar_en_quienes_somos, old.retirado_at)
  then
    raise exception 'Los datos del equipo solo se cambian desde «Editar» en Asesores';
  end if;
  return new;
end;
$$;
revoke all on function public.proteger_campos_equipo() from public, anon, authenticated;
drop trigger if exists tr_proteger_campos_equipo on public.perfiles;
create trigger tr_proteger_campos_equipo
  before update of descripcion_publica, foto_publica_path, mostrar_en_quienes_somos, retirado_at on public.perfiles
  for each row execute function public.proteger_campos_equipo();

-- ------------------------------------------------------------
-- 2. Bucket público de fotos del equipo
-- ------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos-equipo', 'fotos-equipo', true, 2097152, array['image/jpeg', 'image/png'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- ------------------------------------------------------------
-- 3. Editar un asesor o secretario
-- ------------------------------------------------------------
create or replace function public.admin_editar_asesor(
  p_perfil_id   uuid,
  p_nombre      text,
  p_telefono    text,
  p_descripcion text,
  p_mostrar     boolean,
  p_foto_path   text      -- null = no cambiar; '' = quitar la foto
)
returns table (campos text[], foto_anterior text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid    uuid := (select auth.uid());
  v_actual public.perfiles%rowtype;
  v_nombre text := btrim(regexp_replace(coalesce(p_nombre, ''), '\s+', ' ', 'g'));
  v_tel    text := nullif(btrim(coalesce(p_telefono, '')), '');
  v_desc   text := nullif(btrim(coalesce(p_descripcion, '')), '');
  v_foto   text;
  v_campos text[] := '{}';
begin
  if not public.es_admin() then
    raise exception 'Solo un administrador puede editar a alguien del equipo';
  end if;
  if p_perfil_id is null or p_perfil_id = v_uid then
    raise exception 'No puedes editar tus propios datos; debe hacerlo otro administrador';
  end if;

  select * into v_actual from public.perfiles p where p.id = p_perfil_id for update;
  if not found
     or v_actual.rol not in ('asesor'::public.rol_usuario, 'secretario'::public.rol_usuario)
     or v_actual.retirado_at is not null
     or v_actual.eliminado_at is not null then
    raise exception 'No encontramos a esa persona del equipo';
  end if;

  if char_length(v_nombre) < 2 or char_length(v_nombre) > 120 then
    raise exception 'El nombre debe tener entre 2 y 120 caracteres';
  end if;
  if v_tel is not null and v_tel !~ '^3[0-9]{9}$' then
    raise exception 'El celular debe tener 10 dígitos y empezar por 3';
  end if;
  if v_desc is not null and char_length(v_desc) > 400 then
    raise exception 'La descripción puede tener máximo 400 caracteres';
  end if;

  v_foto := case
    when p_foto_path is null then v_actual.foto_publica_path
    when p_foto_path = '' then null
    else p_foto_path
  end;
  if v_foto is not null and v_foto is distinct from v_actual.foto_publica_path
     and split_part(v_foto, '/', 1) <> p_perfil_id::text then
    raise exception 'La foto no corresponde a esta persona';
  end if;

  if v_nombre is distinct from v_actual.nombre_completo then v_campos := array_append(v_campos, 'nombre'); end if;
  if v_tel is distinct from v_actual.telefono then v_campos := array_append(v_campos, 'celular'); end if;
  if v_desc is distinct from v_actual.descripcion_publica then v_campos := array_append(v_campos, 'descripcion'); end if;
  if v_foto is distinct from v_actual.foto_publica_path then v_campos := array_append(v_campos, 'foto'); end if;
  if coalesce(p_mostrar, true) is distinct from v_actual.mostrar_en_quienes_somos then
    v_campos := array_append(v_campos, 'quienes_somos');
  end if;
  if cardinality(v_campos) = 0 then
    raise exception 'No hay cambios para guardar';
  end if;

  perform set_config('ga.editar_datos_asociado', 'si', true);
  perform set_config('ga.editar_equipo', 'si', true);
  update public.perfiles p
     set nombre_completo = v_nombre,
         telefono = v_tel,
         descripcion_publica = v_desc,
         foto_publica_path = v_foto,
         mostrar_en_quienes_somos = coalesce(p_mostrar, true)
   where p.id = p_perfil_id;
  perform set_config('ga.editar_datos_asociado', '', true);
  perform set_config('ga.editar_equipo', '', true);

  insert into public.historial_cambio_datos_perfil (perfil_id, actor_id, campos)
  values (p_perfil_id, v_uid, v_campos);

  return query select v_campos,
    case when v_foto is distinct from v_actual.foto_publica_path then v_actual.foto_publica_path else null end;
end;
$$;
revoke all on function public.admin_editar_asesor(uuid, text, text, text, boolean, text) from public, anon;
grant execute on function public.admin_editar_asesor(uuid, text, text, text, boolean, text) to authenticated;
comment on function public.admin_editar_asesor(uuid, text, text, text, boolean, text) is
  'Solo admin. Edita nombre, celular, descripción, foto y visibilidad en «Quiénes somos» de un asesor o secretario (no el propio). Devuelve los campos cambiados y la foto anterior para borrarla.';

-- ------------------------------------------------------------
-- 4. Eliminar (retirar) a un asesor o secretario
-- ------------------------------------------------------------
create table if not exists public.retiros_equipo (
  id               bigint generated always as identity primary key,
  perfil_id        uuid not null references public.perfiles (id),
  actor_id         uuid references public.perfiles (id) on delete set null,
  reasignado_a     uuid references public.perfiles (id) on delete set null,
  clientes_movidos integer not null default 0,
  motivo           text not null check (char_length(btrim(motivo)) between 5 and 300),
  created_at       timestamptz not null default now()
);
comment on table public.retiros_equipo is
  'Log inmutable de «Eliminar» en Asesores: quién retiró a quién, a quién pasaron sus clientes y por qué.';
create index if not exists ix_retiros_equipo_perfil on public.retiros_equipo (perfil_id);
create index if not exists ix_retiros_equipo_actor on public.retiros_equipo (actor_id);
create index if not exists ix_retiros_equipo_reasignado on public.retiros_equipo (reasignado_a);

alter table public.retiros_equipo enable row level security;
revoke all on public.retiros_equipo from anon, authenticated;
grant select on public.retiros_equipo to authenticated;
drop policy if exists retiros_equipo_select_admin on public.retiros_equipo;
create policy retiros_equipo_select_admin on public.retiros_equipo
  for select to authenticated using ((select public.es_admin()));

create or replace function public.retiros_equipo_inmutables()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  raise exception 'El registro de retiros del equipo no se puede modificar ni borrar';
end;
$$;
revoke all on function public.retiros_equipo_inmutables() from public, anon, authenticated;
drop trigger if exists tr_retiros_equipo_inmutables on public.retiros_equipo;
create trigger tr_retiros_equipo_inmutables
  before update or delete on public.retiros_equipo
  for each row execute function public.retiros_equipo_inmutables();

create or replace function public.admin_eliminar_asesor(
  p_perfil_id    uuid,
  p_reasignar_a  uuid,   -- null = sus clientes quedan sin asesor
  p_motivo       text
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid     uuid := (select auth.uid());
  v_actual  public.perfiles%rowtype;
  v_motivo  text := btrim(regexp_replace(coalesce(p_motivo, ''), '\s+', ' ', 'g'));
  v_clientes integer := 0;
begin
  if not public.es_admin() then
    raise exception 'Solo un administrador puede eliminar a alguien del equipo';
  end if;
  if p_perfil_id is null or p_perfil_id = v_uid then
    raise exception 'No puedes eliminarte a ti mismo; debe hacerlo otro administrador';
  end if;
  if char_length(v_motivo) < 5 or char_length(v_motivo) > 300 then
    raise exception 'El motivo debe tener entre 5 y 300 caracteres';
  end if;

  select * into v_actual from public.perfiles p where p.id = p_perfil_id for update;
  if not found or v_actual.eliminado_at is not null then
    raise exception 'No encontramos a esa persona del equipo';
  end if;
  if v_actual.retirado_at is not null then
    raise exception 'Esta persona ya fue eliminada del equipo';
  end if;
  if v_actual.rol not in ('asesor'::public.rol_usuario, 'secretario'::public.rol_usuario) then
    raise exception 'Los administradores no se eliminan desde aquí';
  end if;

  if p_reasignar_a is not null then
    if p_reasignar_a = p_perfil_id then
      raise exception 'Elige a otra persona para pasarle los clientes';
    end if;
    if not public.puede_atender(p_reasignar_a) then
      raise exception 'La persona elegida no puede atender asociados';
    end if;
  end if;

  -- Clientes (el trigger registrar_cambio_asesor deja cada cambio en historial_cambio_asesor).
  -- Nunca se le asigna a alguien él mismo como asesor.
  update public.perfiles p
     set asesor_id = case when p.id = p_reasignar_a then null else p_reasignar_a end
   where p.asesor_id = p_perfil_id;
  get diagnostics v_clientes = row_count;

  perform set_config('ga.editar_equipo', 'si', true);
  perform set_config('ga.cambio_estado_asociado', 'si', true);
  update public.perfiles p
     set activo = false,
         atiende_asociados = false,
         mostrar_en_quienes_somos = false,
         retirado_at = now()
   where p.id = p_perfil_id;
  perform set_config('ga.editar_equipo', '', true);
  perform set_config('ga.cambio_estado_asociado', '', true);

  -- Mismo historial que «Dar de baja» (si estaba activo).
  if v_actual.activo then
    insert into public.historial_estado_asociado (asociado_id, activo_anterior, activo_nuevo, motivo, admin_id)
    values (p_perfil_id, true, false, 'Eliminado del equipo: ' || left(v_motivo, 270), v_uid);
  end if;

  insert into public.retiros_equipo (perfil_id, actor_id, reasignado_a, clientes_movidos, motivo)
  values (p_perfil_id, v_uid, p_reasignar_a, v_clientes, v_motivo);

  return v_clientes;
end;
$$;
revoke all on function public.admin_eliminar_asesor(uuid, uuid, text) from public, anon;
grant execute on function public.admin_eliminar_asesor(uuid, uuid, text) to authenticated;
comment on function public.admin_eliminar_asesor(uuid, uuid, text) is
  'Solo admin. Retira del equipo a un asesor o secretario (no el propio ni un admin): pasa sus clientes, lo desactiva y lo oculta. No borra la fila. Queda en retiros_equipo.';

-- ------------------------------------------------------------
-- 5. Equipo público para /quienes-somos
-- ------------------------------------------------------------
create or replace function public.obtener_equipo_publico()
returns table (id uuid, nombre text, descripcion text, foto_path text)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.nombre_completo, p.descripcion_publica, p.foto_publica_path
  from public.perfiles p
  where p.rol = 'asesor'::public.rol_usuario
    and p.activo
    and p.retirado_at is null
    and p.eliminado_at is null
    and p.mostrar_en_quienes_somos
  order by p.nombre_completo;
$$;
revoke all on function public.obtener_equipo_publico() from public, anon, authenticated;
grant execute on function public.obtener_equipo_publico() to service_role;
comment on function public.obtener_equipo_publico() is
  'Asesores visibles en «Embajadores» de /quienes-somos: nombre, descripción y foto. Sin cédula, correo ni celular. Solo service_role.';

-- El desplegable de /afiliacion tampoco muestra a quien ya se retiró (activo = false
-- ya lo saca; esto es por si alguien lo reactiva a mano sin quitar retirado_at).
create or replace function public.obtener_asesores_publico()
returns table (id uuid, nombre text)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.nombre_completo
  from public.perfiles p
  where p.activo
    and p.retirado_at is null
    and (
      p.rol = 'asesor'::public.rol_usuario
      or (p.rol = 'admin'::public.rol_usuario and p.atiende_asociados)
    )
  order by p.nombre_completo;
$$;
revoke all on function public.obtener_asesores_publico() from public, anon, authenticated;
grant execute on function public.obtener_asesores_publico() to service_role;
