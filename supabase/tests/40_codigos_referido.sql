-- ============================================================
-- Green Alliance · pgTAP · Códigos de referido con bono
-- (migración 20261202000000).
-- ============================================================
begin;
create extension if not exists pgtap with schema extensions;

select plan(29);

insert into auth.users (id, email, raw_app_meta_data, raw_user_meta_data) values
  ('40000000-0000-4000-a000-0000000000ad', 'r.ad@prueba.test', '{"cedula":"4000000100"}', '{"nombre_completo":"Admin Cuarenta"}'),
  ('40000000-0000-4000-a000-00000000000a', 'r.a@prueba.test', '{"cedula":"4000000001","grado":"PT"}', '{"nombre_completo":"Ana Referente"}'),
  ('40000000-0000-4000-a000-000000000001', 'r.b1@prueba.test', '{"cedula":"4000000011","grado":"PT"}', '{"nombre_completo":"Referido Uno"}'),
  ('40000000-0000-4000-a000-000000000002', 'r.b2@prueba.test', '{"cedula":"4000000012","grado":"PT"}', '{"nombre_completo":"Referido Dos"}'),
  ('40000000-0000-4000-a000-000000000003', 'r.b3@prueba.test', '{"cedula":"4000000013","grado":"PT"}', '{"nombre_completo":"Referido Tres"}'),
  ('40000000-0000-4000-a000-000000000004', 'r.b4@prueba.test', '{"cedula":"4000000014","grado":"PT"}', '{"nombre_completo":"Referido Cuatro"}'),
  ('40000000-0000-4000-a000-000000000005', 'r.b5@prueba.test', '{"cedula":"4000000015","grado":"PT"}', '{"nombre_completo":"Referido Cinco"}'),
  ('40000000-0000-4000-a000-0000000000a5', 'r.as@prueba.test', '{"cedula":"4000000200"}', '{"nombre_completo":"Asesor Sin Codigo"}');
update public.perfiles set rol = 'admin' where id = '40000000-0000-4000-a000-0000000000ad';
update public.perfiles set rol = 'asesor' where id = '40000000-0000-4000-a000-0000000000a5';
-- Que el programa tenga los valores de fábrica aunque otra prueba lo haya cambiado.
update public.configuracion_referidos set activo = true, meta = 5, monto = 500000 where id;

-- ------------------------------------------------------------
-- Asociado: su código y la personalización (una vez)
-- ------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"40000000-0000-4000-a000-00000000000a","role":"authenticated"}';

select ok((select codigo ~ '^[A-HJ-NP-Z2-9]{6}$' from public.mi_codigo_referido()), 'el código aleatorio tiene 6 caracteres sin O, 0, I ni 1');
select is((select codigo from public.mi_codigo_referido()), (select codigo from public.mi_codigo_referido()), 'el código no cambia entre visitas');
select is(public.personalizar_codigo_referido('ab'), 'formato', 'menos de 4 caracteres no se acepta');
select is(public.personalizar_codigo_referido('pu7a'), 'no_permitido', 'una palabra ofensiva con números no se acepta');
select is(public.personalizar_codigo_referido('admin'), 'no_permitido', 'una palabra reservada no se acepta');
select is(public.personalizar_codigo_referido('Ana-Ruiz'), 'ok', 'se personaliza (mayúsculas, sin guiones)');
select is((select codigo from public.mi_codigo_referido()), 'ANARUIZ', 'queda el código personalizado');
select is(public.personalizar_codigo_referido('OTRO'), 'ya_personalizado', 'solo se personaliza una vez');
select throws_ok(
  $$ update public.perfiles set referido_por = '40000000-0000-4000-a000-000000000001' where id = '40000000-0000-4000-a000-00000000000a' $$,
  'El referido de un asociado no se cambia desde aquí',
  'nadie cambia referido_por con un update directo'
);
select throws_ok($$ select * from public.codigos_referido $$, '42501', null, 'la tabla de códigos no se lee directo');
select is((select count(*)::int from public.admin_referidos()), 0, 'un asociado no ve el panel del admin');
select is((select count(*)::int from public.admin_referido_de_asociado('40000000-0000-4000-a000-000000000001')), 0, 'un asociado no ve la ficha de otro');

-- Un asesor no tiene código.
set local request.jwt.claims = '{"sub":"40000000-0000-4000-a000-0000000000a5","role":"authenticated"}';
select is((select count(*)::int from public.mi_codigo_referido()), 0, 'un asesor no tiene código');
select is(public.personalizar_codigo_referido('ASESOR1'), 'sin_permiso', 'un asesor no personaliza');
reset role;
select set_config('request.jwt.claims', '', true);  -- como el servidor (service role): sin usuario

-- ------------------------------------------------------------
-- Servidor: dueño del código; el viejo ya no funciona
-- ------------------------------------------------------------
select is((select asociado_id from public.referente_de_codigo('ana ruiz')), '40000000-0000-4000-a000-00000000000a'::uuid, 'el código personalizado lleva a su dueño');
select is((select count(*)::int from public.referente_de_codigo(
  (select codigo_anterior from public.codigos_referido where asociado_id = '40000000-0000-4000-a000-00000000000a'))), 0,
  'el código anterior dejó de funcionar');

-- ------------------------------------------------------------
-- Bono: se crea solo al 5.º referido en «operando»
-- ------------------------------------------------------------
update public.perfiles set referido_por = '40000000-0000-4000-a000-00000000000a'
 where id in ('40000000-0000-4000-a000-000000000001', '40000000-0000-4000-a000-000000000002', '40000000-0000-4000-a000-000000000003',
              '40000000-0000-4000-a000-000000000004', '40000000-0000-4000-a000-000000000005');
insert into public.procesos_ejecutivos (asociado_id, estado, fecha_inicio_embargo)
select id, 'operando', current_date from public.perfiles
 where id in ('40000000-0000-4000-a000-000000000001', '40000000-0000-4000-a000-000000000002',
              '40000000-0000-4000-a000-000000000003', '40000000-0000-4000-a000-000000000004');
insert into public.procesos_ejecutivos (asociado_id, estado) values ('40000000-0000-4000-a000-000000000005', 'reparto');
select is((select count(*)::int from public.bonos_referido where asociado_id = '40000000-0000-4000-a000-00000000000a'), 0, 'con 4 válidos no hay bono');
update public.procesos_ejecutivos set estado = 'operando', fecha_inicio_embargo = current_date
 where asociado_id = '40000000-0000-4000-a000-000000000005';
select is(
  (select estado || ':' || monto || ':' || referidos_al_ganar from public.bonos_referido where asociado_id = '40000000-0000-4000-a000-00000000000a'),
  'por_revisar:500000:5',
  'al 5.º referido operando se crea el bono por revisar'
);

-- ------------------------------------------------------------
-- Admin: revisar, acordar la forma de pago y pagar
-- ------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"40000000-0000-4000-a000-0000000000ad","role":"authenticated"}';
select is((select referidos_validos from public.admin_referidos() where asociado_id = '40000000-0000-4000-a000-00000000000a'), 5, 'el admin ve 5 válidos');
select is((select count(*)::int from public.admin_referidos_de('40000000-0000-4000-a000-00000000000a') where valido), 5, 'y la lista de los 5');
-- Ficha del asociado en el admin (20261204100000).
select is((select codigo from public.admin_referido_de_asociado('40000000-0000-4000-a000-00000000000a')), 'ANARUIZ', 'el admin ve el código en la ficha del asociado');
select is((select referido_por_codigo from public.admin_referido_de_asociado('40000000-0000-4000-a000-000000000001')), 'ANARUIZ',
  'y en la ficha del referido, quién lo refirió (y se le crea su propio código)');
select throws_ok(
  $$ select public.admin_actualizar_bono_referido('40000000-0000-4000-a000-00000000000a', 'pagado', null) $$,
  'Ese cambio de estado no está permitido',
  'no se paga sin verificar'
);
select throws_ok(
  $$ select public.admin_actualizar_bono_referido('40000000-0000-4000-a000-00000000000a', 'verificado', '') $$,
  'Escriba la forma de pago acordada (3 a 300 caracteres)',
  'verificar exige la forma de pago acordada'
);
select lives_ok(
  $$ select public.admin_actualizar_bono_referido('40000000-0000-4000-a000-00000000000a', 'verificado', 'Transferencia a Nequi, acordado por WhatsApp') $$,
  'se verifica con la forma de pago'
);
select lives_ok(
  $$ select public.admin_actualizar_bono_referido('40000000-0000-4000-a000-00000000000a', 'pagado', 'Comprobante 123') $$,
  'se marca pagado'
);
select is((select count(*)::int from public.historial_bonos_referido where asociado_id = '40000000-0000-4000-a000-00000000000a'), 3,
  'el historial guarda creación, verificación y pago');
select throws_ok(
  $$ select public.admin_configurar_referidos(true, 0, 500000) $$,
  'La meta debe estar entre 1 y 50 referidos',
  'la meta tiene límites'
);
reset role;
select set_config('request.jwt.claims', '', true);  -- como el servidor (service role): sin usuario
select ok(not has_table_privilege('authenticated', 'public.configuracion_referidos', 'UPDATE'), 'authenticated no puede actualizar la configuración');

select * from finish();
rollback;
