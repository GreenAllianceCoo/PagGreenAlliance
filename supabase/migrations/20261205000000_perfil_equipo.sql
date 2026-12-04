-- ============================================================
-- 2026-12-05 — «Mi perfil» para admins, secretarios y asesores
-- (pedido de Sebas, 4-dic-2026).
-- PROPUESTA: Sebas la aplica desde el SQL Editor de Supabase.
-- Va después de 20261204000000_editar_eliminar_asesores (usa sus columnas
-- descripcion_publica y foto_publica_path y el bucket fotos-equipo).
-- Idempotente: se puede correr dos veces.
--
--  editar_mi_perfil(): cada persona del equipo cambia SOLO lo suyo
--    (auth.uid()), nunca lo de otra persona:
--      * celular
--      * descripción (la de «Quiénes somos» para los asesores)
--      * foto de perfil (la misma de «Quiénes somos» y del carné)
--    El nombre NO se cambia aquí: sigue la regla de siempre (proteger_campos_perfil
--    y exigir_rpc_datos_perfil): nadie se cambia su propio nombre, lo hace otro
--    administrador. Tampoco «Mostrar en Quiénes somos», que decide el admin.
--    Solo roles admin, secretario y asesor, activos y no retirados.
--    La foto nueva debe estar en la carpeta de la persona («<su id>/…»): la
--    sube el servidor con service role después de comprobar la sesión.
--    Deja historial en historial_cambio_datos_perfil (solo los nombres de los
--    campos, actor = la misma persona).
-- ============================================================

create or replace function public.editar_mi_perfil(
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

  if v_tel is distinct from v_actual.telefono then v_campos := array_append(v_campos, 'celular'); end if;
  if v_desc is distinct from v_actual.descripcion_publica then v_campos := array_append(v_campos, 'descripcion'); end if;
  if v_foto is distinct from v_actual.foto_publica_path then v_campos := array_append(v_campos, 'foto'); end if;
  if cardinality(v_campos) = 0 then
    raise exception 'No hay cambios para guardar';
  end if;

  -- Abre solo las barreras de descripción y foto (proteger_campos_equipo).
  -- El celular propio ya lo permiten proteger_campos_perfil y exigir_rpc_datos_perfil.
  perform set_config('ga.editar_equipo', 'si', true);
  update public.perfiles p
     set telefono = v_tel,
         descripcion_publica = v_desc,
         foto_publica_path = v_foto
   where p.id = v_uid;
  perform set_config('ga.editar_equipo', '', true);

  insert into public.historial_cambio_datos_perfil (perfil_id, actor_id, campos)
  values (v_uid, v_uid, v_campos);

  return query select v_campos,
    case when v_foto is distinct from v_actual.foto_publica_path then v_actual.foto_publica_path else null end;
end;
$$;
revoke all on function public.editar_mi_perfil(text, text, text) from public, anon;
grant execute on function public.editar_mi_perfil(text, text, text) to authenticated;
comment on function public.editar_mi_perfil(text, text, text) is
  'Admin, secretario o asesor activo: cambia su propio celular, descripción y foto de perfil (la de «Quiénes somos»). Nunca el nombre ni lo de otra persona. Devuelve los campos cambiados y la foto anterior para borrarla.';
