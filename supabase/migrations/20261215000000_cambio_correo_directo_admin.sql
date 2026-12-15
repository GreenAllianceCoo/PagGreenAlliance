-- =============================================================================
-- Cambio del correo de ingreso por el admin SIN solicitud de recuperación
-- (pedido de Sebas, 15-dic-2026).
--
-- Antes el admin solo podía cambiar el correo de ingreso eligiendo una solicitud
-- hecha en /ingresar/recuperar (H-03). Ahora también puede escribir el correo nuevo
-- directamente desde la ficha del asociado. Se mantienen las demás reglas:
--   * solo el admin, con motivo obligatorio (5 a 300 caracteres);
--   * no su propio correo, ni el de sus clientes (RS-01), ni el de alguien a quien
--     le cambió el asesor hace menos de 24 horas;
--   * solo perfiles con rol asociado.
-- La Server Action valida (admin_validar_cambio_correo_directo) ANTES de tocar Auth,
-- cambia el correo en Auth, cierra las sesiones y deja el historial con
-- admin_registrar_cambio_correo_directo. Si había solicitudes pendientes de esa
-- persona: la que pedía ese mismo correo queda «atendida» y las demás «reemplazada».
-- Las funciones con solicitud (admin_validar_cambio_correo / admin_registrar_cambio_correo)
-- no cambian.
-- =============================================================================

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
  ) then
    raise exception 'Otro administrador debe cambiar el correo de tus clientes';
  end if;
  if exists (
    select 1 from public.historial_cambio_asesor h
     where h.perfil_id = p_asociado_id
       and h.actor_id = auth.uid()
       and h.created_at > now() - interval '24 hours'
  ) then
    raise exception 'Otro administrador debe cambiar el correo: cambiaste el asesor de esta persona hace menos de 24 horas';
  end if;

  return v_correo;
end;
$$;

revoke all on function public.admin_validar_cambio_correo_directo(uuid, text, text) from public, anon;
grant execute on function public.admin_validar_cambio_correo_directo(uuid, text, text) to authenticated;

create or replace function public.admin_registrar_cambio_correo_directo(
  p_asociado_id  uuid,
  p_correo_nuevo text,
  p_motivo       text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_motivo    text := btrim(coalesce(p_motivo, ''));
  v_correo    text;
  v_solicitud uuid;
  v_id        uuid;
begin
  v_correo := public.admin_validar_cambio_correo_directo(p_asociado_id, p_correo_nuevo, v_motivo);

  -- El correo que quedó en Auth debe ser el que escribió el admin.
  if not exists (
    select 1 from auth.users u
     where u.id = p_asociado_id
       and lower(btrim(u.email::text)) = v_correo
  ) then
    raise exception 'El correo de ingreso actual no coincide con el correo nuevo';
  end if;

  -- Si la persona había pedido justo ese correo, esa solicitud queda atendida.
  update public.solicitudes_recuperacion_acceso
     set estado = 'atendida',
         resuelta_por = auth.uid(),
         resuelta_at = now(),
         motivo_resolucion = v_motivo
   where id = (
     select s.id from public.solicitudes_recuperacion_acceso s
      where s.perfil_id = p_asociado_id and s.estado = 'pendiente'
        and lower(btrim(s.correo_nuevo)) = v_correo
      order by s.created_at desc limit 1
   )
  returning id into v_solicitud;

  -- Las demás pendientes de la misma persona quedan sin efecto.
  update public.solicitudes_recuperacion_acceso
     set estado = 'reemplazada',
         resuelta_por = auth.uid(),
         resuelta_at = now(),
         motivo_resolucion = 'El administrador cambió el correo de ingreso directamente'
   where perfil_id = p_asociado_id and estado = 'pendiente';

  -- El trigger de auth.users ya dejó una fila 'auth' hace un momento: se completa.
  update public.historial_cambio_correo_ingreso
     set actor_id = auth.uid(), origen = 'admin', motivo = v_motivo, solicitud_id = v_solicitud
   where id = (
     select h.id from public.historial_cambio_correo_ingreso h
      where h.perfil_id = p_asociado_id and h.origen = 'auth'
        and h.created_at > now() - interval '2 minutes'
      order by h.created_at desc limit 1
   )
  returning id into v_id;

  if v_id is null then
    insert into public.historial_cambio_correo_ingreso (perfil_id, actor_id, origen, motivo, solicitud_id)
    values (p_asociado_id, auth.uid(), 'admin', v_motivo, v_solicitud)
    returning id into v_id;
  end if;

  return v_id;
end;
$$;

revoke all on function public.admin_registrar_cambio_correo_directo(uuid, text, text) from public, anon;
grant execute on function public.admin_registrar_cambio_correo_directo(uuid, text, text) to authenticated;
