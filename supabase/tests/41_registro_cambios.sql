-- ============================================================
-- Green Alliance · pgTAP · Registro de cambios de configuración
-- (migración 20261204200000).
-- ============================================================
begin;
create extension if not exists pgtap with schema extensions;

select plan(24);

insert into auth.users (id, email, raw_app_meta_data, raw_user_meta_data) values
  ('41000000-0000-4000-a000-0000000000ad', 'rc.ad@prueba.test', '{"cedula":"4100000100"}', '{"nombre_completo":"Admin Registro"}'),
  ('41000000-0000-4000-a000-0000000000a5', 'rc.se@prueba.test', '{"cedula":"4100000200"}', '{"nombre_completo":"Secretario Registro"}'),
  ('41000000-0000-4000-a000-00000000000a', 'rc.a@prueba.test', '{"cedula":"4100000001","grado":"PT"}', '{"nombre_completo":"Asociado Registro"}');
update public.perfiles set rol = 'admin' where id = '41000000-0000-4000-a000-0000000000ad';
update public.perfiles set rol = 'secretario' where id = '41000000-0000-4000-a000-0000000000a5';

-- Lo que hizo el servidor antes de este momento no interesa para las cuentas de abajo.
create temp table marca as select coalesce(max(id), 0) as id from public.registro_cambios;
grant select on marca to authenticated;

-- ------------------------------------------------------------
-- Admin: cambios que deben quedar registrados
-- ------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"41000000-0000-4000-a000-0000000000ad","role":"authenticated"}';

insert into public.convenios (id, nombre_empresa, sector, activo)
  values ('41000000-0000-4000-b000-000000000001', 'Convenio Registro S.A.S.', 'Salud', true);

select is(
  (select operacion || '|' || etiqueta || '|' || (actor_id = '41000000-0000-4000-a000-0000000000ad')::text
     from public.registro_cambios where tabla = 'convenios' and id > (select id from marca) order by id desc limit 1),
  'insert|Convenio Registro S.A.S.|true',
  'crear un convenio queda registrado con el nombre y el admin que lo hizo'
);

update public.convenios set sector = 'Bienestar', orden = 99 where id = '41000000-0000-4000-b000-000000000001';

select is(
  (select antes::text || ' → ' || despues::text
     from public.registro_cambios where tabla = 'convenios' and operacion = 'update' and id > (select id from marca) order by id desc limit 1),
  '{"sector": "Salud"} → {"sector": "Bienestar"}',
  'en un cambio se guarda solo lo que cambió (el orden se ignora)'
);

update public.convenios set orden = 7 where id = '41000000-0000-4000-b000-000000000001';
select is(
  (select count(*)::int from public.registro_cambios where tabla = 'convenios' and operacion = 'update' and id > (select id from marca)),
  1,
  'reordenar convenios no llena el registro'
);

update public.grados_credito set tasa_interes_mensual = 0.0600 where grado = 'PT' and porcentaje = '50';
select is(
  (select registro_id || '|' || (despues ->> 'tasa_interes_mensual')
     from public.registro_cambios where tabla = 'grados_credito' and id > (select id from marca) order by id desc limit 1),
  'PT · 50|0.06000000',
  'cambiar una tasa queda registrado con grado y porcentaje'
);

select public.admin_cambiar_pausa_cuenta(true, 'Mantenimiento');
select is(
  (select despues ->> 'cuenta_pausada' from public.registro_cambios where tabla = 'configuracion_plataforma' and id > (select id from marca) order by id desc limit 1),
  'true',
  'pausar la plataforma queda registrado'
);
select ok(
  (select not (despues ? 'actualizado_at') from public.registro_cambios where tabla = 'configuracion_plataforma' and id > (select id from marca) order by id desc limit 1),
  'las marcas de tiempo no se registran'
);
select public.admin_cambiar_pausa_cuenta(false, null);

-- Valores de fábrica primero, por si otra prueba o un uso local los cambió.
select public.admin_configurar_referidos(true, 5, 500000);
select public.admin_configurar_referidos(true, 5, 600000);
select is(
  (select (antes ->> 'monto') || '→' || (despues ->> 'monto') from public.registro_cambios where tabla = 'configuracion_referidos' and id > (select id from marca) order by id desc limit 1),
  '500000→600000',
  'cambiar el bono de referidos queda registrado'
);
select public.admin_configurar_referidos(true, 5, 500000);

select public.admin_crear_aviso('Aviso general', 'Hola a todos los asociados');
select is(
  (select count(*)::int from public.registro_cambios where tabla = 'avisos_asociados' and etiqueta = 'Aviso general' and id > (select id from marca)),
  1,
  'un aviso general queda registrado'
);

delete from public.convenios where id = '41000000-0000-4000-b000-000000000001';
select is(
  (select antes ->> 'nombre_empresa' from public.registro_cambios where tabla = 'convenios' and operacion = 'delete' and id > (select id from marca)),
  'Convenio Registro S.A.S.',
  'borrar un convenio guarda cómo estaba'
);

-- La página del admin.
select is(
  (select count(*)::int from public.admin_registro_cambios(p_tabla => 'convenios', p_actor => '41000000-0000-4000-a000-0000000000ad', p_limite => 100)
     where id > (select id from marca)),
  3,
  'admin_registro_cambios filtra por sección y persona'
);
select is(
  (select actor_nombre from public.admin_registro_cambios(p_tabla => 'grados_credito', p_limite => 1)),
  'Admin Registro',
  'admin_registro_cambios trae el nombre de quien hizo el cambio'
);
select is(
  (select count(*)::int from public.admin_registro_cambios(p_limite => 2)),
  2,
  'admin_registro_cambios pagina'
);
select ok(
  (select total >= 8 from public.admin_registro_cambios(p_limite => 1)),
  'admin_registro_cambios devuelve el total para paginar'
);

-- Nadie edita ni borra el registro, ni siquiera un admin.
select throws_ok($$ update public.registro_cambios set etiqueta = 'x' $$, '42501', null, 'un admin no puede editar el registro');
select throws_ok($$ delete from public.registro_cambios $$, '42501', null, 'un admin no puede borrar el registro');
select throws_ok(
  $$ insert into public.registro_cambios (tabla, registro_id, operacion) values ('convenios', 'x', 'insert') $$,
  '42501', null,
  'un admin no puede escribir en el registro a mano'
);

-- ------------------------------------------------------------
-- Secretario y asociado: no ven el registro
-- ------------------------------------------------------------
set local request.jwt.claims = '{"sub":"41000000-0000-4000-a000-0000000000a5","role":"authenticated"}';
select is_empty($$ select 1 from public.registro_cambios $$, 'un secretario no lee el registro');
select throws_ok($$ select * from public.admin_registro_cambios() $$, '42501', null, 'un secretario no usa admin_registro_cambios');

set local request.jwt.claims = '{"sub":"41000000-0000-4000-a000-00000000000a","role":"authenticated"}';
select is_empty($$ select 1 from public.registro_cambios $$, 'un asociado no lee el registro');
select throws_ok($$ select * from public.admin_registro_cambios() $$, '42501', null, 'un asociado no usa admin_registro_cambios');

-- Cambiar su código de referido sí queda (crearlo no).
select lives_ok($$ select public.mi_codigo_referido() $$, 'el asociado obtiene su código');
select lives_ok($$ select public.personalizar_codigo_referido('Registro-Uno') $$, 'el asociado personaliza su código');

reset role;
select is(
  (select etiqueta from public.registro_cambios where tabla = 'codigos_referido' and id > (select id from marca) order by id desc limit 1),
  'REGISTROUNO',
  'personalizar un código de referido queda registrado; crearlo no'
);

-- Ni service_role puede borrar el registro.
set local role service_role;
select throws_ok($$ delete from public.registro_cambios $$, '42501', null, 'service_role tampoco borra el registro');
reset role;

select * from finish();
rollback;
