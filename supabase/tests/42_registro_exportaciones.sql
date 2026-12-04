-- ============================================================
-- Green Alliance · pgTAP · Cada descarga de una lista del admin queda en el
-- registro de cambios (migración 20261205200000).
-- ============================================================
begin;
create extension if not exists pgtap with schema extensions;

select plan(11);

insert into auth.users (id, email, raw_app_meta_data, raw_user_meta_data) values
  ('42000000-0000-4000-a000-0000000000ad', 'ex.ad@prueba.test', '{"cedula":"4200000100"}', '{"nombre_completo":"Admin Exporta"}'),
  ('42000000-0000-4000-a000-0000000000a5', 'ex.se@prueba.test', '{"cedula":"4200000200"}', '{"nombre_completo":"Secretario Exporta"}');
update public.perfiles set rol = 'admin' where id = '42000000-0000-4000-a000-0000000000ad';
update public.perfiles set rol = 'secretario' where id = '42000000-0000-4000-a000-0000000000a5';

set local role authenticated;
set local request.jwt.claims = '{"sub":"42000000-0000-4000-a000-0000000000ad","role":"authenticated"}';

select lives_ok(
  $$ select public.admin_registrar_exportacion('creditos', 'xlsx', 12, '{"estado":"aprobado"}') $$,
  'un admin registra una descarga'
);
select is(
  (select operacion || '|' || registro_id || '|' || etiqueta || '|' || (despues ->> 'filas') || '|' || (despues -> 'filtros' ->> 'estado') || '|' || actor_nombre
     from public.registro_cambios where tabla = 'exportaciones' order by id desc limit 1),
  'export|creditos|xlsx|12|aprobado|Admin Exporta',
  'queda la lista, el formato, las filas, los filtros y quién'
);
select is(
  (select descripcion_ok from (select count(*) = 1 as descripcion_ok from public.admin_registro_cambios(p_tabla => 'exportaciones', p_actor => '42000000-0000-4000-a000-0000000000ad')) x),
  true,
  'la descarga se ve en el registro del admin'
);
select throws_ok($$ select public.admin_registrar_exportacion('perfiles', 'xlsx', 1) $$, '22023', null, 'solo listas conocidas');
select throws_ok($$ select public.admin_registrar_exportacion('asociados', 'pdf', 1) $$, '22023', null, 'solo xlsx o csv');
select throws_ok($$ select public.admin_registrar_exportacion('asociados', 'csv', -1) $$, '22023', null, 'filas no negativas');
select throws_ok($$ select public.admin_registrar_exportacion('asociados', 'csv', 1, '[1,2]') $$, '22023', null, 'los filtros son un objeto');
select throws_ok(
  $$ select public.admin_registrar_exportacion('asociados', 'csv', 1, jsonb_build_object('q', repeat('x', 600))) $$,
  '22023', null, 'los filtros son cortos'
);
select throws_ok($$ update public.registro_cambios set etiqueta = 'csv' where tabla = 'exportaciones' $$, '42501', null, 'la descarga no se puede editar');

set local request.jwt.claims = '{"sub":"42000000-0000-4000-a000-0000000000a5","role":"authenticated"}';
select throws_ok($$ select public.admin_registrar_exportacion('asociados', 'csv', 1) $$, '42501', null, 'un secretario no exporta');

set local role anon;
select throws_ok($$ select public.admin_registrar_exportacion('asociados', 'csv', 1) $$, '42501', null, 'anon no exporta');

select * from finish();
rollback;
