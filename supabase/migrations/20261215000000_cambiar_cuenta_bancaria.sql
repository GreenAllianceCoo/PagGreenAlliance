-- ============================================================
-- El asociado cambia su cuenta bancaria (cuenta de nómina) desde /cuenta/perfil
-- (pedido de Sebas, 15-dic-2026). Cada cambio avisa a la cooperativa en
-- /admin/alertas y deja el antes y el después en el historial de cambios.
--
--  1. Nuevo tipo de alerta 'cambio_cuenta' (public.tipo_alerta_asociado).
--  2. proteger_campos_perfil(): el asociado sigue sin poder cambiar la nómina
--     con un UPDATE directo; solo la abre cambiar_mi_cuenta_nomina() para su
--     propia fila (ga.cambiar_mi_cuenta, dentro de la transacción).
--  3. cambiar_mi_cuenta_nomina(entidad, tipo, número): solo el asociado en
--     sesión, activo y sobre SU fila (auth.uid(); no recibe id). Valida igual
--     que la afiliación, guarda, registra antes/después en
--     historial_cambio_datos_perfil (lo ve el admin en «Cambios») y crea la
--     alerta. Si ya había una alerta de cambio de cuenta pendiente, la sube
--     con la hora nueva (el índice único deja una pendiente por tipo); cada
--     cambio queda igual en el historial.
--
-- Se puede pegar completa en el SQL Editor de Supabase (una sola vez).
-- El valor nuevo del tipo solo se usa dentro de funciones plpgsql, así que
-- funciona aunque todo corra en una sola transacción. Idempotente.
-- ============================================================

-- ------------------------------------------------------------
-- 1. Tipo de alerta
-- ------------------------------------------------------------
alter type public.tipo_alerta_asociado add value if not exists 'cambio_cuenta';

comment on table public.alertas_asociado is
  'Avisos del asociado al admin (retiro anticipado, renovación, cambio de cuenta bancaria). Se crean con crear_alerta_asociado() o cambiar_mi_cuenta_nomina() y se cierran con admin_marcar_alerta_atendida().';

-- ------------------------------------------------------------
-- 2. proteger_campos_perfil: misma versión de 20261205100000 + la excepción
--    de la nómina propia.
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
      -- Excepción (15-dic-2026): su propia cuenta de nómina, solo por cambiar_mi_cuenta_nomina().
      if (new.nomina_entidad, new.nomina_tipo, new.nomina_numero)
         is distinct from (old.nomina_entidad, old.nomina_tipo, old.nomina_numero)
         and not (new.id = auth.uid() and coalesce(current_setting('ga.cambiar_mi_cuenta', true), '') = 'si') then
        raise exception 'No puede modificar su cuenta de nómina; solicítelo a la administración';
      end if;
    end if;
  end if;
  return new;
end;
$$;
revoke all on function public.proteger_campos_perfil() from public, anon, authenticated;

-- ------------------------------------------------------------
-- 3. El asociado cambia su cuenta
-- ------------------------------------------------------------
create or replace function public.cambiar_mi_cuenta_nomina(
  p_entidad text,
  p_tipo    public.tipo_cuenta_nomina,
  p_numero  text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid     uuid := (select auth.uid());
  v_actual  public.perfiles%rowtype;
  v_entidad text := btrim(regexp_replace(coalesce(p_entidad, ''), '\s+', ' ', 'g'));
  v_numero  text := regexp_replace(coalesce(p_numero, ''), '[\s.\-]', '', 'g');
  v_alerta  uuid;
begin
  if v_uid is null then
    raise exception 'Debes iniciar sesión';
  end if;

  select * into v_actual from public.perfiles p where p.id = v_uid for update;
  if not found or v_actual.rol <> 'asociado'::public.rol_usuario or v_actual.eliminado_at is not null then
    raise exception 'Solo un asociado puede cambiar su cuenta bancaria';
  end if;
  if not v_actual.activo then
    raise exception 'Tu cuenta está inactiva. Comunícate con la cooperativa.';
  end if;

  if char_length(v_entidad) < 2 or char_length(v_entidad) > 60 then
    raise exception 'El nombre de la entidad debe tener entre 2 y 60 caracteres';
  end if;
  if p_tipo is null then
    raise exception 'Elige el tipo de cuenta';
  end if;
  if p_tipo = 'deposito_electronico'::public.tipo_cuenta_nomina then
    if v_numero !~ '^3[0-9]{9}$' then
      raise exception 'El número de tu billetera es tu celular: 10 dígitos que empiezan por 3';
    end if;
  elsif v_numero !~ '^[0-9]{6,20}$' then
    raise exception 'El número de cuenta debe tener solo números, entre 6 y 20 dígitos';
  end if;

  if (v_entidad, p_tipo, v_numero)
     is not distinct from (v_actual.nomina_entidad, v_actual.nomina_tipo, v_actual.nomina_numero) then
    raise exception 'Esa ya es la cuenta que tienes registrada';
  end if;

  perform set_config('ga.cambiar_mi_cuenta', 'si', true);
  update public.perfiles p
     set nomina_entidad = v_entidad,
         nomina_tipo = p_tipo,
         nomina_numero = v_numero
   where p.id = v_uid;
  perform set_config('ga.cambiar_mi_cuenta', '', true);

  -- Antes y después: el admin lo ve en «Cambios» (autor: el asociado).
  insert into public.historial_cambio_datos_perfil (perfil_id, actor_id, campos, valores_anteriores, valores_nuevos)
  values (
    v_uid,
    v_uid,
    array['nomina'],
    jsonb_build_object('nomina_entidad', v_actual.nomina_entidad,
                       'nomina_tipo', v_actual.nomina_tipo,
                       'nomina_numero', v_actual.nomina_numero),
    jsonb_build_object('nomina_entidad', v_entidad,
                       'nomina_tipo', p_tipo,
                       'nomina_numero', v_numero)
  );

  -- Alerta en /admin/alertas: una pendiente por asociado; si ya había, se actualiza la hora.
  update public.alertas_asociado a
     set created_at = now()
   where a.asociado_id = v_uid
     and a.tipo = 'cambio_cuenta'::public.tipo_alerta_asociado
     and a.estado = 'pendiente'::public.estado_alerta_asociado
  returning a.id into v_alerta;
  if v_alerta is null then
    insert into public.alertas_asociado (asociado_id, tipo)
    values (v_uid, 'cambio_cuenta'::public.tipo_alerta_asociado);
  end if;
end;
$$;
revoke all on function public.cambiar_mi_cuenta_nomina(text, public.tipo_cuenta_nomina, text) from public, anon;
grant execute on function public.cambiar_mi_cuenta_nomina(text, public.tipo_cuenta_nomina, text) to authenticated;
comment on function public.cambiar_mi_cuenta_nomina(text, public.tipo_cuenta_nomina, text) is
  'El asociado en sesión (activo) cambia SU cuenta de nómina. Valida, guarda, deja antes/después en historial_cambio_datos_perfil y crea (o actualiza) la alerta «cambio_cuenta» para el admin.';

comment on column public.perfiles.nomina_entidad is 'Cuenta de nómina. La cambia el admin («Editar datos») o el propio asociado con cambiar_mi_cuenta_nomina() (avisa al admin).';
comment on column public.perfiles.nomina_tipo is 'Cuenta de nómina. La cambia el admin («Editar datos») o el propio asociado con cambiar_mi_cuenta_nomina() (avisa al admin).';
comment on column public.perfiles.nomina_numero is 'Cuenta de nómina. La cambia el admin («Editar datos») o el propio asociado con cambiar_mi_cuenta_nomina() (avisa al admin).';
