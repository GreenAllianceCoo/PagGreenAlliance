-- ============================================================
-- Green Alliance · pgTAP · Buscador Ctrl+K del admin (migración 20261209100000).
-- ============================================================
begin;
create extension if not exists pgtap with schema extensions;

select plan(14);

insert into auth.users (id, email, raw_app_meta_data, raw_user_meta_data) values
  ('44000000-0000-4000-a000-0000000000ad', 'bu.ad@prueba.test', '{"cedula":"4400000100"}', '{"nombre_completo":"Admin Buscador"}'),
  ('44000000-0000-4000-a000-0000000000a5', 'bu.se@prueba.test', '{"cedula":"4400000200"}', '{"nombre_completo":"Secretaria Buscador"}'),
  ('44000000-0000-4000-a000-0000000000e1', 'bu.as@prueba.test', '{"cedula":"4400000300"}', '{"nombre_completo":"Asesora Ñúñez Buscador"}'),
  ('44000000-0000-4000-a000-0000000000a1', 'bu.a1@prueba.test', '{"cedula":"4400009876","grado":"PT"}', '{"nombre_completo":"Ramón Pérez Zuluaga"}'),
  ('44000000-0000-4000-a000-0000000000a2', 'bu.a2@prueba.test', '{"cedula":"4400005555","grado":"PT"}', '{"nombre_completo":"Ana 100% Real"}'),
  ('44000000-0000-4000-a000-0000000000a3', 'bu.a3@prueba.test', '{"cedula":"4400006666","grado":"PT"}', '{"nombre_completo":"Eliminado Pérez Zuluaga"}');
update public.perfiles set rol = 'admin' where id = '44000000-0000-4000-a000-0000000000ad';
update public.perfiles set rol = 'secretario' where id = '44000000-0000-4000-a000-0000000000a5';
update public.perfiles set rol = 'asesor' where id = '44000000-0000-4000-a000-0000000000e1';
update public.perfiles set eliminado_at = now() where id = '44000000-0000-4000-a000-0000000000a3';
insert into public.convenios (nombre_empresa, sector, activo) values ('Óptica Zuluaga', 'Salud', true);

set local role authenticated;
set local request.jwt.claims = '{"sub":"44000000-0000-4000-a000-0000000000ad","role":"authenticated"}';

select is(public.admin_buscar('r'), '[]'::jsonb, 'con menos de 2 letras no busca');
select is(
  (select r ->> 'titulo' from jsonb_array_elements(public.admin_buscar('ramon perez')) r where r ->> 'tipo' = 'asociado'),
  'Ramón Pérez Zuluaga',
  'encuentra sin tildes ni mayúsculas'
);
select is(
  (select r ->> 'href' from jsonb_array_elements(public.admin_buscar('RAMÓN')) r where r ->> 'tipo' = 'asociado'),
  '/admin/asociados/44000000-0000-4000-a000-0000000000a1',
  'lleva a la ficha del asociado'
);
select is(
  (select r ->> 'titulo' from jsonb_array_elements(public.admin_buscar('9876')) r),
  'Ramón Pérez Zuluaga',
  'encuentra por parte de la cédula'
);
select ok(
  (select bool_and(r ->> 'detalle' like 'C.C. ••9876%') from jsonb_array_elements(public.admin_buscar('4400009876')) r),
  'la cédula sale enmascarada (solo los últimos 4)'
);
select ok(
  position('4400009876' in public.admin_buscar('4400009876')::text) = 0,
  'la cédula completa no aparece en el resultado'
);
select is(
  (select count(*)::int from jsonb_array_elements(public.admin_buscar('zuluaga')) r where r ->> 'tipo' = 'asociado'),
  1,
  'los asociados eliminados no salen'
);
select is(
  (select r ->> 'titulo' from jsonb_array_elements(public.admin_buscar('zuluaga')) r where r ->> 'tipo' = 'convenio'),
  'Óptica Zuluaga',
  'el admin encuentra convenios'
);
select is(
  (select r ->> 'detalle' from jsonb_array_elements(public.admin_buscar('nunez')) r where r ->> 'tipo' = 'equipo'),
  'Asesor',
  'el admin encuentra al equipo (ñ y tildes incluidas)'
);
select is(
  (select r ->> 'titulo' from jsonb_array_elements(public.admin_buscar('100%')) r),
  'Ana 100% Real',
  'el % se busca como texto, no como comodín'
);
select is(jsonb_array_length(public.admin_buscar('_%')), 0, 'solo comodines no trae a todos');
select throws_ok($$ select public.admin_buscar(repeat('a', 61)) $$, '22023', null, 'búsquedas muy largas no');

set local request.jwt.claims = '{"sub":"44000000-0000-4000-a000-0000000000a5","role":"authenticated"}';
select is(
  (select array_agg(distinct r ->> 'tipo') from jsonb_array_elements(public.admin_buscar('zuluaga')) r),
  array['asociado'],
  'la secretaría ve asociados, pero no convenios ni equipo'
);

set local request.jwt.claims = '{"sub":"44000000-0000-4000-a000-0000000000a1","role":"authenticated"}';
select throws_ok($$ select public.admin_buscar('ramon') $$, '42501', null, 'un asociado no puede buscar');

select * from finish();
rollback;
