-- =============================================================================
-- Administrador principal (pedido de Sebas, 15-dic-2026)
--
-- RS-01 dice que ningún admin cambia datos sensibles de SUS PROPIOS clientes
-- (correo de ingreso, datos, cédula, fotos de afiliación): lo hace otro admin.
-- Sebas pidió que el administrador principal (Ricardo) sí pueda hacerlo aunque
-- sean sus clientes. Quién es principal NO se guarda en el repo (es público):
-- se marca con un INSERT en public.admins_principales desde el SQL Editor.
--
-- Sigue igual para todos, también para el principal:
--   * nadie cambia SUS PROPIOS datos, correo, cédula ni fotos;
--   * motivo obligatorio, historial y avisos.
-- =============================================================================

create table if not exists public.admins_principales (
  perfil_id  uuid primary key references public.perfiles (id) on delete cascade,
  created_at timestamptz not null default now()
);

comment on table public.admins_principales is
  'Administradores que pueden cambiar datos sensibles de sus propios clientes (excepción a RS-01). Se llena a mano desde el SQL Editor; nadie la lee ni la escribe desde la app.';

alter table public.admins_principales enable row level security;
revoke all on public.admins_principales from public, anon, authenticated;
-- Sin políticas: solo la lee es_admin_principal() (security definer).

create or replace function public.es_admin_principal()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select public.es_admin())
     and exists (select 1 from public.admins_principales a where a.perfil_id = auth.uid());
$$;

revoke all on function public.es_admin_principal() from public, anon;
grant execute on function public.es_admin_principal() to authenticated;

-- Funciones que repiten RS-01: misma definición que la última versión, con la
-- excepción del administrador principal en la regla de «sus clientes».

create or replace function public.admin_validar_cambio_correo(
  p_asociado_id  uuid,
  p_solicitud_id uuid,
  p_motivo       text
)
returns table (o_solicitud_id uuid, o_correo_nuevo text, o_celular_coincide boolean)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_motivo text := btrim(coalesce(p_motivo, ''));
  v_sol    record;
begin
  if not (select public.es_admin()) then
    raise exception 'Solo un administrador puede cambiar el correo de ingreso';
  end if;
  if char_length(v_motivo) < 5 or char_length(v_motivo) > 300 then
    raise exception 'El motivo debe tener entre 5 y 300 caracteres';
  end if;
  if p_asociado_id = auth.uid() then
    raise exception 'No puedes cambiar tu propio correo de ingreso desde aquí; usa tu perfil';
  end if;
  if not exists (
    select 1 from public.perfiles p
     where p.id = p_asociado_id and p.rol = 'asociado'::public.rol_usuario
  ) then
    raise exception 'El asociado no existe';
  end if;
  -- RS-01: quien atiende al asociado no puede cambiarle el correo.
  if exists (
    select 1 from public.perfiles p
     where p.id = p_asociado_id and p.asesor_id = auth.uid()
  ) and not (select public.es_admin_principal()) then
    raise exception 'Otro administrador debe cambiar el correo de tus clientes';
  end if;
  -- Tampoco si fue él quien le cambió el asesor hace poco (se saltaría RS-01).
  if exists (
    select 1 from public.historial_cambio_asesor h
     where h.perfil_id = p_asociado_id
       and h.actor_id = auth.uid()
       and h.created_at > now() - interval '24 hours'
  ) and not (select public.es_admin_principal()) then
    raise exception 'Otro administrador debe cambiar el correo: cambiaste el asesor de esta persona hace menos de 24 horas';
  end if;

  select s.id, s.correo_nuevo, s.celular_coincide, s.created_at into v_sol
    from public.solicitudes_recuperacion_acceso s
   where s.id = p_solicitud_id
     and s.perfil_id = p_asociado_id
     and s.estado = 'pendiente';
  if not found then
    if not exists (
      select 1 from public.solicitudes_recuperacion_acceso s
       where s.perfil_id = p_asociado_id and s.estado = 'pendiente'
    ) then
      raise exception 'No hay una solicitud de recuperación pendiente de esta persona';
    end if;
    raise exception 'La solicitud elegida no es una solicitud pendiente de esta persona';
  end if;
  -- H-03: la solicitud debe haber esperado al menos 10 minutos (tiempo para que
  -- la persona real lo note y para verificar la identidad por fuera).
  if v_sol.created_at > now() - interval '10 minutes' then
    raise exception 'La solicitud debe tener al menos 10 minutos de creada';
  end if;

  return query select v_sol.id, v_sol.correo_nuevo, v_sol.celular_coincide;
end;
$$;

create or replace function public.admin_validar_cambio_correo_directo(
  p_asociado_id  uuid,
  p_correo_nuevo text,
  p_motivo       text
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_motivo text := btrim(coalesce(p_motivo, ''));
  v_correo text := lower(btrim(coalesce(p_correo_nuevo, '')));
begin
  if not (select public.es_admin()) then
    raise exception 'Solo un administrador puede cambiar el correo de ingreso';
  end if;
  if char_length(v_motivo) < 5 or char_length(v_motivo) > 300 then
    raise exception 'El motivo debe tener entre 5 y 300 caracteres';
  end if;
  if char_length(v_correo) > 254 or v_correo !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    raise exception 'El correo nuevo no es válido';
  end if;
  if p_asociado_id = auth.uid() then
    raise exception 'No puedes cambiar tu propio correo de ingreso desde aquí; usa tu perfil';
  end if;
  if not exists (
    select 1 from public.perfiles p
     where p.id = p_asociado_id and p.rol = 'asociado'::public.rol_usuario
  ) then
    raise exception 'El asociado no existe';
  end if;
  -- RS-01: quien atiende al asociado no puede cambiarle el correo.
  if exists (
    select 1 from public.perfiles p
     where p.id = p_asociado_id and p.asesor_id = auth.uid()
  ) and not (select public.es_admin_principal()) then
    raise exception 'Otro administrador debe cambiar el correo de tus clientes';
  end if;
  if exists (
    select 1 from public.historial_cambio_asesor h
     where h.perfil_id = p_asociado_id
       and h.actor_id = auth.uid()
       and h.created_at > now() - interval '24 hours'
  ) and not (select public.es_admin_principal()) then
    raise exception 'Otro administrador debe cambiar el correo: cambiaste el asesor de esta persona hace menos de 24 horas';
  end if;

  return v_correo;
end;
$$;

create or replace function public.admin_editar_datos_asociado(
  p_asociado_id uuid,
  p_nombre text,
  p_telefono text,
  p_correo_institucional text,
  p_nomina_entidad text,
  p_nomina_tipo public.tipo_cuenta_nomina,
  p_nomina_numero text)
returns text[]
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid     uuid := (select auth.uid());
  v_actual  public.perfiles%rowtype;
  v_correo  text := nullif(lower(btrim(coalesce(p_correo_institucional, ''))), '');
  v_campos  text[] := '{}';
  v_sensibles text[] := '{}';
  v_antes   jsonb := '{}'::jsonb;
  v_despues jsonb := '{}'::jsonb;
  v_fecha   text := to_char(now() at time zone 'America/Bogota', 'DD/MM/YYYY');
begin
  if not public.es_admin() then
    raise exception 'Solo un administrador puede editar los datos de un asociado';
  end if;
  if p_asociado_id is null or p_asociado_id = v_uid then
    raise exception 'No puedes editar tus propios datos; debe hacerlo otro administrador';
  end if;

  select * into v_actual from public.perfiles p where p.id = p_asociado_id for update;
  if not found or v_actual.rol <> 'asociado'::public.rol_usuario or v_actual.eliminado_at is not null then
    raise exception 'No encontramos al asociado';
  end if;
  if v_actual.asesor_id = v_uid and not (select public.es_admin_principal()) then
    raise exception 'Es uno de tus clientes: otro administrador debe editar sus datos';
  end if;

  if v_correo is not null then
    if v_actual.institucion is null then
      raise exception 'El asociado no tiene institución registrada: no se puede guardar un correo institucional';
    end if;
    if split_part(v_correo, '@', 2) <> all (public.dominios_correo_institucional(v_actual.institucion)) then
      raise exception 'El correo institucional no es del dominio de su institución';
    end if;
  end if;

  if p_nombre is distinct from v_actual.nombre_completo then
    v_campos := array_append(v_campos, 'nombre');
    v_antes := v_antes || jsonb_build_object('nombre', v_actual.nombre_completo);
    v_despues := v_despues || jsonb_build_object('nombre', p_nombre);
  end if;
  if p_telefono is distinct from v_actual.telefono then
    v_campos := array_append(v_campos, 'celular');
    v_antes := v_antes || jsonb_build_object('celular', v_actual.telefono);
    v_despues := v_despues || jsonb_build_object('celular', p_telefono);
  end if;
  if v_correo is distinct from v_actual.correo_institucional then
    v_campos := array_append(v_campos, 'correo_institucional');
    v_sensibles := array_append(v_sensibles, 'tu correo institucional');
    v_antes := v_antes || jsonb_build_object('correo_institucional', v_actual.correo_institucional);
    v_despues := v_despues || jsonb_build_object('correo_institucional', v_correo);
  end if;
  if (p_nomina_entidad, p_nomina_tipo, p_nomina_numero)
     is distinct from (v_actual.nomina_entidad, v_actual.nomina_tipo, v_actual.nomina_numero) then
    v_campos := array_append(v_campos, 'nomina');
    v_sensibles := array_append(v_sensibles, 'tu cuenta de nómina');
    v_antes := v_antes || jsonb_build_object('nomina_entidad', v_actual.nomina_entidad,
                                             'nomina_tipo', v_actual.nomina_tipo,
                                             'nomina_numero', v_actual.nomina_numero);
    v_despues := v_despues || jsonb_build_object('nomina_entidad', p_nomina_entidad,
                                                 'nomina_tipo', p_nomina_tipo,
                                                 'nomina_numero', p_nomina_numero);
  end if;
  if cardinality(v_campos) = 0 then
    raise exception 'No hay cambios para guardar';
  end if;

  perform set_config('ga.editar_datos_asociado', 'si', true);
  update public.perfiles p
     set nombre_completo = p_nombre,
         telefono = p_telefono,
         correo_institucional = v_correo,
         nomina_entidad = p_nomina_entidad,
         nomina_tipo = p_nomina_tipo,
         nomina_numero = p_nomina_numero
   where p.id = p_asociado_id;
  perform set_config('ga.editar_datos_asociado', '', true);

  insert into public.historial_cambio_datos_perfil (perfil_id, actor_id, campos, valores_anteriores, valores_nuevos)
  values (p_asociado_id, v_uid, v_campos, v_antes, v_despues);

  -- RS-M2: el asociado se entera la próxima vez que entra (sin los valores nuevos).
  if cardinality(v_sensibles) > 0 then
    insert into public.avisos_asociados (titulo, mensaje, creado_por, destinatario_id)
    values (
      'Actualizamos tus datos',
      'El ' || v_fecha || ' la cooperativa actualizó ' || array_to_string(v_sensibles, ' y ') ||
        '. Si no pediste este cambio, escríbenos por WhatsApp.',
      v_uid,
      p_asociado_id
    );
  end if;

  return v_campos;
end;
$$;

create or replace function public.admin_cambiar_cedula(p_asociado_id uuid, p_cedula text, p_motivo text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid    uuid := (select auth.uid());
  v_actual public.perfiles%rowtype;
  v_cedula text := regexp_replace(coalesce(p_cedula, ''), '[[:space:].-]', '', 'g');
  v_motivo text := btrim(coalesce(p_motivo, ''));
  v_fecha  text := to_char(now() at time zone 'America/Bogota', 'DD/MM/YYYY');
begin
  if not public.es_admin() then
    raise exception 'Solo un administrador puede cambiar la cédula de un asociado';
  end if;
  if p_asociado_id is null or p_asociado_id = v_uid then
    raise exception 'No puedes cambiar tu propia cédula; debe hacerlo otro administrador';
  end if;
  if char_length(v_motivo) not between 5 and 300 then
    raise exception 'El motivo debe tener entre 5 y 300 caracteres';
  end if;
  if regexp_replace(v_motivo, '[[:space:].-]', '', 'g') ~ '[0-9]{6,}' then
    raise exception 'El motivo no debe incluir números de cédula';
  end if;

  select * into v_actual from public.perfiles p where p.id = p_asociado_id for update;
  if not found or v_actual.rol <> 'asociado'::public.rol_usuario or v_actual.eliminado_at is not null then
    raise exception 'No encontramos al asociado';
  end if;
  if v_actual.asesor_id = v_uid and not (select public.es_admin_principal()) then
    raise exception 'Es uno de tus clientes: otro administrador debe cambiar su cédula';
  end if;

  if v_cedula !~ '^[0-9]{6,10}$' then
    raise exception 'La cédula debe tener solo números, entre 6 y 10 dígitos.';
  end if;
  if v_cedula = v_actual.cedula then
    raise exception 'La cédula nueva es igual a la actual';
  end if;
  if exists (select 1 from public.perfiles p where p.cedula = v_cedula)
     or exists (select 1 from public.solicitudes_afiliacion s
                 where s.cedula = v_cedula and s.estado in ('pendiente', 'contactado')) then
    raise exception 'Esa cédula ya tiene cuenta u otra solicitud en curso';
  end if;

  begin
    perform set_config('ga.cambiar_cedula', 'si', true);
    update public.perfiles p set cedula = v_cedula where p.id = p_asociado_id;
    perform set_config('ga.cambiar_cedula', '', true);
  exception when unique_violation then
    raise exception 'Esa cédula ya tiene cuenta u otra solicitud en curso';
  end;

  perform set_config('ga.editar_afiliacion', 'si', true);
  update public.solicitudes_afiliacion s set cedula = v_cedula where s.cedula = v_actual.cedula;
  perform set_config('ga.editar_afiliacion', '', true);

  update auth.users u
     set raw_app_meta_data = coalesce(u.raw_app_meta_data, '{}'::jsonb) || jsonb_build_object('cedula', v_cedula)
   where u.id = p_asociado_id;

  insert into public.historial_cambio_datos_perfil (perfil_id, actor_id, campos, motivo, valores_anteriores, valores_nuevos)
  values (p_asociado_id, v_uid, array['cedula'], v_motivo,
          jsonb_build_object('cedula', v_actual.cedula), jsonb_build_object('cedula', v_cedula));

  insert into public.avisos_asociados (titulo, mensaje, creado_por, destinatario_id)
  values (
    'Actualizamos tus datos',
    'El ' || v_fecha || ' la cooperativa actualizó tu número de cédula. Desde ahora ingresas con el número nuevo. '
      || 'Si no pediste este cambio, escríbenos por WhatsApp.',
    v_uid,
    p_asociado_id
  );
end;
$$;

create or replace function public.admin_cambiar_foto_afiliacion(
  p_asociado_id uuid,
  p_campo       text,
  p_ruta        text,
  p_motivo      text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid       uuid := (select auth.uid());
  v_perfil    public.perfiles%rowtype;
  v_sol       public.solicitudes_afiliacion%rowtype;
  v_sol_id    uuid;
  v_motivo    text := btrim(coalesce(p_motivo, ''));
  v_tipo      text := case p_campo
                        when 'foto_cedula_frente'  then 'frente'
                        when 'foto_cedula_reverso' then 'reverso'
                        when 'foto_selfie'         then 'selfie'
                      end;
  v_anterior  text;
  v_nueva     text := 'afiliacion-documentos/' || coalesce(p_ruta, '');
begin
  if not public.es_admin() then
    raise exception 'Solo un administrador puede cambiar las fotos de un asociado';
  end if;
  if p_asociado_id is null or p_asociado_id = v_uid then
    raise exception 'No puedes cambiar tus propias fotos; debe hacerlo otro administrador';
  end if;
  if v_tipo is null then
    raise exception 'Esa foto no existe';
  end if;
  if char_length(v_motivo) not between 5 and 300 then
    raise exception 'El motivo debe tener entre 5 y 300 caracteres';
  end if;

  select * into v_perfil from public.perfiles p where p.id = p_asociado_id;
  if not found or v_perfil.rol <> 'asociado'::public.rol_usuario or v_perfil.eliminado_at is not null then
    raise exception 'No encontramos al asociado';
  end if;
  if v_perfil.asesor_id = v_uid and not (select public.es_admin_principal()) then
    raise exception 'Es uno de tus clientes: otro administrador debe cambiar sus fotos';
  end if;

  v_sol_id := public.afiliacion_vigente_de_asociado(p_asociado_id);
  if v_sol_id is null then
    raise exception 'El asociado no tiene una afiliación aprobada con fotos';
  end if;
  select * into v_sol from public.solicitudes_afiliacion s where s.id = v_sol_id for update;

  if p_ruta is null or p_ruta !~ ('^solicitudes/' || v_sol_id::text || '/' || v_tipo || '-[0-9a-f-]{36}\.(jpg|png|webp)$') then
    raise exception 'La ruta de la foto no es válida';
  end if;
  if not exists (select 1 from storage.objects o where o.bucket_id = 'afiliacion-documentos' and o.name = p_ruta) then
    raise exception 'El archivo de la foto no se encontró';
  end if;

  v_anterior := case p_campo
                  when 'foto_cedula_frente'  then v_sol.foto_cedula_frente
                  when 'foto_cedula_reverso' then v_sol.foto_cedula_reverso
                  else v_sol.foto_selfie
                end;
  if v_anterior is not distinct from v_nueva then
    raise exception 'Esa ya es la foto actual';
  end if;

  perform set_config('ga.cambiar_foto_afiliacion', 'si', true);
  update public.solicitudes_afiliacion s
     set foto_cedula_frente  = case when p_campo = 'foto_cedula_frente'  then v_nueva else s.foto_cedula_frente end,
         foto_cedula_reverso = case when p_campo = 'foto_cedula_reverso' then v_nueva else s.foto_cedula_reverso end,
         foto_selfie         = case when p_campo = 'foto_selfie'         then v_nueva else s.foto_selfie end
   where s.id = v_sol_id;
  perform set_config('ga.cambiar_foto_afiliacion', '', true);

  insert into public.historial_fotos_afiliacion (asociado_id, solicitud_id, campo, ruta_anterior, ruta_nueva, actor_id, motivo)
  values (p_asociado_id, v_sol_id, p_campo, v_anterior, v_nueva, v_uid, v_motivo);
end;
$$;
