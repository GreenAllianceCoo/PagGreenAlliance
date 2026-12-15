-- ============================================================
-- Green Alliance · pgTAP · El asociado cambia su cuenta bancaria
-- (migración 20261215000000).
-- ============================================================
begin;
create extension if not exists pgtap with schema extensions;

select plan(17);

insert into auth.users (id, email, raw_app_meta_data, raw_user_meta_data) values
  ('45000000-0000-4000-a000-0000000000ad', 'c.ad@prueba.test', '{"cedula":"4500000100"}', '{"nombre_completo":"Admin Cuarenta y cinco"}'),
  ('45000000-0000-4000-a000-00000000000a', 'c.a1@prueba.test', '{"cedula":"4500000001","grado":"PT"}', '{"nombre_completo":"Ana Cuenta"}'),
  ('45000000-0000-4000-a000-00000000000b', 'c.a2@prueba.test', '{"cedula":"4500000002","grado":"PT"}', '{"nombre_completo":"Beto Ajeno"}'),
  ('45000000-0000-4000-a000-00000000000c', 'c.a3@prueba.test', '{"cedula":"4500000003","grado":"PT"}', '{"nombre_completo":"Caro Inactiva"}');
update public.perfiles set rol = 'admin' where id = '45000000-0000-4000-a000-0000000000ad';
update public.perfiles
   set institucion = 'policia', nomina_entidad = 'Bancolombia', nomina_tipo = 'ahorros', nomina_numero = '1111111111'
 where id in ('45000000-0000-4000-a000-00000000000a', '45000000-0000-4000-a000-00000000000b', '45000000-0000-4000-a000-00000000000c');
update public.perfiles set activo = false where id = '45000000-0000-4000-a000-00000000000c';

-- ------------------------------------------------------------
-- Ana (asociada) en sesión
-- ------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"45000000-0000-4000-a000-00000000000a","role":"authenticated"}';

select throws_ok($$ update public.perfiles set nomina_numero = '2222222222' where id = '45000000-0000-4000-a000-00000000000a' $$,
  'P0001', 'No puede modificar su cuenta de nómina; solicítelo a la administración',
  'un UPDATE directo de la nómina sigue bloqueado');

select throws_ok($$ select public.cambiar_mi_cuenta_nomina('Davivienda', 'ahorros', '12') $$,
  'P0001', 'El número de cuenta debe tener solo números, entre 6 y 20 dígitos', 'número corto: no');
select throws_ok($$ select public.cambiar_mi_cuenta_nomina('Nequi', 'deposito_electronico', '1234567890') $$,
  'P0001', 'El número de tu billetera es tu celular: 10 dígitos que empiezan por 3', 'billetera sin celular: no');
select throws_ok($$ select public.cambiar_mi_cuenta_nomina('B', 'ahorros', '1234567') $$,
  'P0001', 'El nombre de la entidad debe tener entre 2 y 60 caracteres', 'entidad muy corta: no');
select throws_ok($$ select public.cambiar_mi_cuenta_nomina('Bancolombia', 'ahorros', '1111111111') $$,
  'P0001', 'Esa ya es la cuenta que tienes registrada', 'la misma cuenta: no');

select lives_ok($$ select public.cambiar_mi_cuenta_nomina('Davivienda', 'corriente', '0550-1234.5678') $$,
  'cambia su propia cuenta');
reset role;

select is((select nomina_entidad || '|' || nomina_tipo || '|' || nomina_numero from public.perfiles where id = '45000000-0000-4000-a000-00000000000a'),
  'Davivienda|corriente|055012345678', 'la cuenta nueva quedó guardada (número limpio)');
select is((select nomina_numero from public.perfiles where id = '45000000-0000-4000-a000-00000000000b'),
  '1111111111', 'la de otro asociado no cambia');
select is((select count(*)::int from public.alertas_asociado
            where asociado_id = '45000000-0000-4000-a000-00000000000a' and tipo = 'cambio_cuenta' and estado = 'pendiente'),
  1, 'se crea una alerta para el admin');
select ok((select valores_anteriores ->> 'nomina_numero' = '1111111111'
              and valores_nuevos ->> 'nomina_numero' = '055012345678'
              and actor_id = perfil_id
             from public.historial_cambio_datos_perfil
            where perfil_id = '45000000-0000-4000-a000-00000000000a' order by id desc limit 1),
  'el historial guarda antes y después, con el asociado como autor');

-- Segundo cambio con la alerta aún pendiente: sigue una sola alerta, dos registros en el historial.
set local role authenticated;
set local request.jwt.claims = '{"sub":"45000000-0000-4000-a000-00000000000a","role":"authenticated"}';
select lives_ok($$ select public.cambiar_mi_cuenta_nomina('Nequi', 'deposito_electronico', '3001234567') $$,
  'un segundo cambio también funciona');
reset role;
select is((select count(*)::int from public.alertas_asociado
            where asociado_id = '45000000-0000-4000-a000-00000000000a' and tipo = 'cambio_cuenta' and estado = 'pendiente'),
  1, 'sigue una sola alerta pendiente');
select is((select count(*)::int from public.historial_cambio_datos_perfil where perfil_id = '45000000-0000-4000-a000-00000000000a'),
  2, 'cada cambio queda en el historial');

-- Beto no ve la alerta de Ana; el admin sí.
set local role authenticated;
set local request.jwt.claims = '{"sub":"45000000-0000-4000-a000-00000000000b","role":"authenticated"}';
select is((select count(*)::int from public.alertas_asociado where asociado_id = '45000000-0000-4000-a000-00000000000a'),
  0, 'otro asociado no ve la alerta');
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"45000000-0000-4000-a000-0000000000ad","role":"authenticated"}';
select is((select count(*)::int from public.alertas_asociado where tipo = 'cambio_cuenta'), 1, 'el admin ve la alerta');
select throws_ok($$ select public.cambiar_mi_cuenta_nomina('Davivienda', 'ahorros', '1234567') $$,
  'P0001', 'Solo un asociado puede cambiar su cuenta bancaria', 'un admin no usa esta función');
reset role;

-- Inactiva: no.
set local role authenticated;
set local request.jwt.claims = '{"sub":"45000000-0000-4000-a000-00000000000c","role":"authenticated"}';
select throws_ok($$ select public.cambiar_mi_cuenta_nomina('Davivienda', 'ahorros', '1234567') $$,
  'P0001', 'Tu cuenta está inactiva. Comunícate con la cooperativa.', 'un asociado inactivo no cambia la cuenta');
reset role;

select * from finish();
rollback;
