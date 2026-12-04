-- ============================================================
-- 2026-12-04 (2) — «Mi perfil»: cada quien pone su NOMBRE COMPLETO
-- (pedido de Sebas: en la base algunos nombres están incompletos).
-- Va después de 20261205000000_perfil_equipo. Idempotente.
-- PROPUESTA: Sebas la aplica desde el SQL Editor de Supabase.
--
--  1. proteger_campos_perfil(): igual que antes (20261003300000), con UNA
--     excepción: alguien que no es admin puede cambiar SU PROPIO nombre solo
--     dentro de editar_mi_perfil() (marca ga.editar_mi_perfil). Nada más cambia.
--  2. editar_mi_perfil(): ahora también recibe el nombre (2 a 120 caracteres).
--     Sigue siendo solo para admin, secretario o asesor activo y solo su fila
--     (auth.uid()). Queda en historial_cambio_datos_perfil con «nombre».
--     Se borra la versión anterior de 3 parámetros.
-- ============================================================

-- ------------------------------------------------------------
-- 1. Barrera de campos del perfil
-- ------------------------------------------------------------
create or replace function public.proteger_campos_perfil()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is not null then
    if new.id is distinct from old.id then raise exception 'No se puede cambiar el id de un perfil'; end if;
    if new.created_at is distinct from old.created_at then raise exception 'No se puede cambiar la fecha de creación del perfil'; end if;
    -- Ni siquiera un admin cambia su propio rol: debe hacerlo otro admin.
    if new.rol is distinct from old.rol and new.id = auth.uid() then raise exception 'No puede modificar su propio rol'; end if;

    if not public.es_admin() then
      if new.rol is distinct from old.rol then raise exception 'No puede modificar su propio rol'; end if;
      if new.grado is distinct from old.grado then raise exception 'No puede modificar su propio grado; solicítelo a la administración'; end if;
      if new.cedula is distinct from old.cedula then raise exception 'No puede modificar su número de cédula'; end if;
      -- Excepción (4-dic-2026): su propio nombre desde «Mi perfil» (editar_mi_perfil abre ga.editar_mi_perfil).
      if new.nombre_completo is distinct from old.nombre_completo
         and not (new.id = auth.uid() and coalesce(current_setting('ga.editar_mi_perfil', true), '') = 'si') then
        raise exception 'No puede modificar su nombre; solicítelo a la administración';
      end if;
      if new.asesor_id is distinct from old.asesor_id
         and not (public.es_secretario() and coalesce(current_setting('ga.secretario_asigna_asesor', true), '') = 'si') then
        raise exception 'No puede modificar su propio asesor; solicítelo a la administración';
      end if;
      if new.institucion is distinct from old.institucion then raise exception 'No puede modificar su institución; solicítelo a la administración'; end if;
      if new.activo is distinct from old.activo then raise exception 'No puede modificar su estado de asociado; solicítelo a la administración'; end if;
      if new.atiende_asociados is distinct from old.atiende_asociados then raise exception 'No puede modificar si atiende asociados; solicítelo a la administración'; end if;
      if new.correo_institucional is distinct from old.correo_institucional then raise exception 'No puede modificar su correo institucional; solicítelo a la administración'; end if;
      if (new.nomina_entidad, new.nomina_tipo, new.nomina_numero)
         is distinct from (old.nomina_entidad, old.nomina_tipo, old.nomina_numero) then
        raise exception 'No puede modificar su cuenta de nómina; solicítelo a la administración';
      end if;
    end if;
  end if;
  return new;
end;
$$;
revoke all on function public.proteger_campos_perfil() from public, anon, authenticated;

-- ------------------------------------------------------------
-- 2. editar_mi_perfil() con nombre
-- ------------------------------------------------------------
drop function if exists public.editar_mi_perfil(text, text, text);

create or replace function public.editar_mi_perfil(
  p_nombre      text,
  p_telefono    text,
  p_descripcion text,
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
  if v_uid is null then
    raise exception 'Inicia sesión para editar tu perfil';
  end if;

  select * into v_actual from public.perfiles p where p.id = v_uid for update;
  if not found
     or v_actual.rol not in ('admin'::public.rol_usuario, 'secretario'::public.rol_usuario, 'asesor'::public.rol_usuario)
     or not v_actual.activo
     or v_actual.retirado_at is not null
     or v_actual.eliminado_at is not null then
    raise exception 'Solo el equipo de Green Alliance tiene perfil';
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
     and split_part(v_foto, '/', 1) <> v_uid::text then
    raise exception 'La foto no corresponde a tu perfil';
  end if;

  if v_nombre is distinct from v_actual.nombre_completo then v_campos := array_append(v_campos, 'nombre'); end if;
  if v_tel is distinct from v_actual.telefono then v_campos := array_append(v_campos, 'celular'); end if;
  if v_desc is distinct from v_actual.descripcion_publica then v_campos := array_append(v_campos, 'descripcion'); end if;
  if v_foto is distinct from v_actual.foto_publica_path then v_campos := array_append(v_campos, 'foto'); end if;
  if cardinality(v_campos) = 0 then
    raise exception 'No hay cambios para guardar';
  end if;

  -- Abre, solo dentro de esta transacción y para su propia fila: nombre
  -- (proteger_campos_perfil y exigir_rpc_datos_perfil) y descripción/foto
  -- (proteger_campos_equipo).
  perform set_config('ga.editar_mi_perfil', 'si', true);
  perform set_config('ga.editar_datos_asociado', 'si', true);
  perform set_config('ga.editar_equipo', 'si', true);
  update public.perfiles p
     set nombre_completo = v_nombre,
         telefono = v_tel,
         descripcion_publica = v_desc,
         foto_publica_path = v_foto
   where p.id = v_uid;
  perform set_config('ga.editar_mi_perfil', '', true);
  perform set_config('ga.editar_datos_asociado', '', true);
  perform set_config('ga.editar_equipo', '', true);

  insert into public.historial_cambio_datos_perfil (perfil_id, actor_id, campos)
  values (v_uid, v_uid, v_campos);

  return query select v_campos,
    case when v_foto is distinct from v_actual.foto_publica_path then v_actual.foto_publica_path else null end;
end;
$$;
revoke all on function public.editar_mi_perfil(text, text, text, text) from public, anon;
grant execute on function public.editar_mi_perfil(text, text, text, text) to authenticated;
comment on function public.editar_mi_perfil(text, text, text, text) is
  'Admin, secretario o asesor activo: cambia su propio nombre completo, celular, descripción y foto de perfil (la de «Quiénes somos»). Nunca lo de otra persona. Devuelve los campos cambiados y la foto anterior para borrarla.';
