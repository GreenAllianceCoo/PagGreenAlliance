-- ============================================================
-- Buscador Ctrl+K del panel de administración (función 4 del plan aprobado
-- el 2026-12-04).
--
-- admin_buscar(p_texto) busca por nombre o cédula, sin importar tildes ni
-- mayúsculas, y devuelve pocos resultados ya listos para mostrar:
--   - asociados               (admin y secretario)
--   - solicitudes de afiliación (admin y secretario)
--   - equipo: asesores y secretarios (solo admin)
--   - convenios                (solo admin)
-- La cédula sale enmascarada (solo los últimos 4 dígitos): se puede buscar
-- por la cédula completa, pero la ventana del buscador no la muestra entera.
-- No cambia qué puede leer cada rol: son los mismos datos que ya ven en sus
-- listas, solo más a mano.
-- ============================================================

create or replace function public.texto_buscable(p text)
returns text
language sql
immutable
parallel safe
set search_path = ''
as $$
  select translate(lower(coalesce(p, '')), 'áàäâéèëêíìïîóòöôúùüûñç', 'aaaaeeeeiiiioooouuuunc');
$$;

create or replace function public.admin_buscar(p_texto text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_admin boolean := coalesce(public.es_admin(), false);
  v_texto text := btrim(coalesce(p_texto, ''));
  v_q text;
  v_digitos text;
  v_patron text;
  v_resultado jsonb;
begin
  if not coalesce(public.es_admin_o_secretario(), false) then
    raise exception 'Solo el equipo administrativo puede buscar' using errcode = '42501';
  end if;
  if char_length(v_texto) < 2 then
    return '[]'::jsonb;
  end if;
  if char_length(v_texto) > 60 then
    raise exception 'La búsqueda es muy larga' using errcode = '22023';
  end if;

  v_q := public.texto_buscable(v_texto);
  -- % y _ del texto se buscan literalmente.
  v_patron := '%' || replace(replace(replace(v_q, '\', '\\'), '%', '\%'), '_', '\_') || '%';
  v_digitos := regexp_replace(v_texto, '\D', '', 'g');
  if char_length(v_digitos) < 3 then
    v_digitos := null;
  end if;

  with
  asociados as (
    select jsonb_build_object(
             'tipo', 'asociado',
             'id', p.id,
             'titulo', coalesce(nullif(btrim(p.nombre_completo), ''), 'Sin nombre'),
             'detalle', concat_ws(' · ',
                          'C.C. ••' || right(p.cedula, 4),
                          p.grado::text,
                          case p.institucion::text when 'policia' then 'Policía' when 'ejercito' then 'Ejército' end,
                          case when not p.activo then 'Inactivo' end),
             'href', '/admin/asociados/' || p.id) as r,
           row_number() over (order by (public.texto_buscable(p.nombre_completo) like v_q || '%') desc, p.nombre_completo) as n
      from public.perfiles p
     where p.rol = 'asociado'::public.rol_usuario
       and p.eliminado_at is null
       and (public.texto_buscable(p.nombre_completo) like v_patron
            or (v_digitos is not null and p.cedula like '%' || v_digitos || '%'))
     order by n
     limit 6
  ),
  afiliaciones as (
    select jsonb_build_object(
             'tipo', 'afiliacion',
             'id', a.id,
             'titulo', coalesce(nullif(btrim(a.nombre), ''), nullif(btrim(concat_ws(' ', a.nombres, a.apellidos)), ''), 'Sin nombre'),
             'detalle', concat_ws(' · ',
                          'Solicitud de afiliación',
                          initcap(a.estado::text),
                          'C.C. ••' || right(a.cedula, 4)),
             'href', '/admin/afiliaciones/' || a.id) as r,
           row_number() over (order by a.created_at desc) as n
      from public.solicitudes_afiliacion a
     where public.texto_buscable(coalesce(nullif(btrim(a.nombre), ''), concat_ws(' ', a.nombres, a.apellidos))) like v_patron
        or (v_digitos is not null and a.cedula like '%' || v_digitos || '%')
     order by n
     limit 4
  ),
  equipo as (
    select jsonb_build_object(
             'tipo', 'equipo',
             'id', p.id,
             'titulo', coalesce(nullif(btrim(p.nombre_completo), ''), 'Sin nombre'),
             'detalle', concat_ws(' · ',
                          case p.rol::text when 'asesor' then 'Asesor' when 'secretario' then 'Secretaría' end,
                          case when not p.activo then 'Inactivo' end),
             'href', '/admin/asesores/' || p.id) as r,
           row_number() over (order by p.nombre_completo) as n
      from public.perfiles p
     where v_admin
       and p.rol in ('asesor'::public.rol_usuario, 'secretario'::public.rol_usuario)
       and p.retirado_at is null
       and p.eliminado_at is null
       and (public.texto_buscable(p.nombre_completo) like v_patron
            or (v_digitos is not null and p.cedula like '%' || v_digitos || '%'))
     order by n
     limit 3
  ),
  convenios as (
    select jsonb_build_object(
             'tipo', 'convenio',
             'id', c.id,
             'titulo', c.nombre_empresa,
             'detalle', concat_ws(' · ', 'Convenio', c.sector, case when not c.activo then 'Inactivo' end),
             'href', '/admin/convenios') as r,
           row_number() over (order by c.nombre_empresa) as n
      from public.convenios c
     where v_admin
       and public.texto_buscable(c.nombre_empresa) like v_patron
     order by n
     limit 3
  )
  select coalesce(jsonb_agg(x.r order by x.grupo, x.n), '[]'::jsonb)
    into v_resultado
    from (
      select r, 1 as grupo, n from asociados
      union all select r, 2, n from afiliaciones
      union all select r, 3, n from equipo
      union all select r, 4, n from convenios
    ) x;

  return v_resultado;
end;
$$;

revoke all on function public.admin_buscar(text) from public, anon;
grant execute on function public.admin_buscar(text) to authenticated;
revoke all on function public.texto_buscable(text) from public, anon;
grant execute on function public.texto_buscable(text) to authenticated;
