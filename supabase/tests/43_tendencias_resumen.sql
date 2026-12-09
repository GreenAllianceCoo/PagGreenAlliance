-- ============================================================
-- Green Alliance · pgTAP · Series por mes para las gráficas del Resumen
-- del admin (migración 20261209000000).
-- ============================================================
begin;
create extension if not exists pgtap with schema extensions;

select plan(13);

insert into auth.users (id, email, raw_app_meta_data, raw_user_meta_data) values
  ('43000000-0000-4000-a000-0000000000ad', 'te.ad@prueba.test', '{"cedula":"4300000100"}', '{"nombre_completo":"Admin Tendencias"}'),
  ('43000000-0000-4000-a000-0000000000a5', 'te.se@prueba.test', '{"cedula":"4300000200"}', '{"nombre_completo":"Secretario Tendencias"}'),
  ('43000000-0000-4000-a000-0000000000a1', 'te.as@prueba.test', '{"cedula":"4300000300","grado":"PT"}', '{"nombre_completo":"Asociado Tendencias"}');
update public.perfiles set rol = 'admin' where id = '43000000-0000-4000-a000-0000000000ad';
update public.perfiles set rol = 'secretario' where id = '43000000-0000-4000-a000-0000000000a5';

-- Meses de referencia en hora de Bogotá: hace 3 meses y hace 2 meses.
create temp table ref as
select date_trunc('month', now() at time zone 'America/Bogota') - interval '3 months' as m3,
       date_trunc('month', now() at time zone 'America/Bogota') - interval '2 months' as m2;
grant select on ref to authenticated;

-- Línea base (antes de insertar), leída como admin.
set local role authenticated;
set local request.jwt.claims = '{"sub":"43000000-0000-4000-a000-0000000000ad","role":"authenticated"}';
create temp table base as select public.admin_tendencias_resumen(12) as t;
reset role;

-- Datos con fechas controladas (sin triggers, para fijar fechas pasadas).
set local session_replication_role = replica;
insert into public.solicitudes_credito
  (asociado_id, porcentaje_devolucion, monto_solicitado, cuota_mensual, grado, tasa_interes_mensual, grado_asociado, porcentaje_credito, estado, fecha_solicitud, fecha_respuesta, fecha_desembolso)
select '43000000-0000-4000-a000-0000000000a1', '50', 700000, 0, 'PT', 0.02, 'PT', 50, 'aprobado',
       (m3 + interval '10 days') at time zone 'America/Bogota',
       (m3 + interval '11 days') at time zone 'America/Bogota',
       (m3 + interval '12 days')::date
  from ref;
-- Pendiente: cuenta como solicitada, no como aprobada ni desembolsada.
insert into public.solicitudes_credito
  (asociado_id, porcentaje_devolucion, monto_solicitado, cuota_mensual, grado, tasa_interes_mensual, grado_asociado, porcentaje_credito, estado, fecha_solicitud)
select '43000000-0000-4000-a000-0000000000a1', '50', 300000, 0, 'PT', 0.02, 'PT', 50, 'pendiente',
       (m3 + interval '15 days') at time zone 'America/Bogota'
  from ref;
-- Afiliación a las 23:30 del último día del mes m3 en Bogotá (en UTC ya es el mes siguiente).
insert into public.solicitudes_afiliacion (
  nombres, apellidos, cedula, grado, institucion, celular, nequi, email,
  foto_cedula_frente, foto_cedula_reverso, foto_selfie, acepto_datos_at, created_at
)
select 'Prueba', 'Tendencias', '4300000400', 'PT', 'ejercito', '3000000000', '3000000000',
       'prueba.tendencias@ejercito.mil.co', 'x/f.jpg', 'x/r.jpg', 'x/s.jpg', now(),
       (m2 - interval '30 minutes') at time zone 'America/Bogota'
  from ref;
update public.perfiles set created_at = (select (m2 + interval '5 days') at time zone 'America/Bogota' from ref)
 where id = '43000000-0000-4000-a000-0000000000a1';
set local session_replication_role = origin;

set local role authenticated;
set local request.jwt.claims = '{"sub":"43000000-0000-4000-a000-0000000000ad","role":"authenticated"}';

create temp view delta as
select n.e ->> 'mes' as mes,
       (n.e ->> 'monto_solicitado')::numeric   - (b.e ->> 'monto_solicitado')::numeric   as solicitado,
       (n.e ->> 'monto_aprobado')::numeric     - (b.e ->> 'monto_aprobado')::numeric     as aprobado,
       (n.e ->> 'monto_desembolsado')::numeric - (b.e ->> 'monto_desembolsado')::numeric as desembolsado,
       (n.e ->> 'afiliaciones')::int     - (b.e ->> 'afiliaciones')::int     as afiliaciones,
       (n.e ->> 'nuevos_asociados')::int - (b.e ->> 'nuevos_asociados')::int as nuevos
  from jsonb_array_elements(public.admin_tendencias_resumen(12)) with ordinality n(e, i)
  join (select e, i from base, jsonb_array_elements(base.t) with ordinality x(e, i)) b on b.i = n.i;

select is(jsonb_array_length(public.admin_tendencias_resumen(12)), 12, 'devuelve 12 meses');
select is(jsonb_array_length(public.admin_tendencias_resumen(6)), 6, 'o los que se pidan');
select is(
  public.admin_tendencias_resumen(12) -> 11 ->> 'mes',
  to_char(now() at time zone 'America/Bogota', 'YYYY-MM'),
  'el último es el mes en curso en Bogotá'
);
select is(
  (select array_agg(k order by k) from jsonb_object_keys(public.admin_tendencias_resumen(1) -> 0) k),
  array['afiliaciones','mes','monto_aprobado','monto_desembolsado','monto_solicitado','nuevos_asociados'],
  'solo cifras agregadas, sin datos personales'
);
select is(
  (select solicitado || '|' || aprobado || '|' || desembolsado from delta where mes = (select to_char(m3, 'YYYY-MM') from ref)),
  '1000000|700000|700000',
  'suma solicitado, aprobado y desembolsado en su mes'
);
select is(
  (select afiliaciones from delta where mes = (select to_char(m3, 'YYYY-MM') from ref)),
  1,
  'la afiliación de las 23:30 del último día cuenta en ese mes (hora de Bogotá)'
);
select is((select afiliaciones from delta where mes = (select to_char(m2, 'YYYY-MM') from ref)), 0, 'y no en el siguiente');
select is((select nuevos from delta where mes = (select to_char(m2, 'YYYY-MM') from ref)), 1, 'cuenta el asociado nuevo en su mes');
select is(
  (select count(*)::int from delta
    where mes not in (select to_char(m3, 'YYYY-MM') from ref union all select to_char(m2, 'YYYY-MM') from ref)
      and (solicitado <> 0 or aprobado <> 0 or desembolsado <> 0 or afiliaciones <> 0
           -- El asociado se creó este mes y se movió a m2: este mes baja en 1.
           or nuevos <> case when mes = to_char(now() at time zone 'America/Bogota', 'YYYY-MM') then -1 else 0 end)),
  0,
  'los demás meses no cambian'
);
select throws_ok($$ select public.admin_tendencias_resumen(0) $$, '22023', null, 'mínimo 1 mes');
select throws_ok($$ select public.admin_tendencias_resumen(25) $$, '22023', null, 'máximo 24 meses');

set local request.jwt.claims = '{"sub":"43000000-0000-4000-a000-0000000000a5","role":"authenticated"}';
select is(jsonb_array_length(public.admin_tendencias_resumen(12)), 12, 'el secretario también la ve');

set local request.jwt.claims = '{"sub":"43000000-0000-4000-a000-0000000000a1","role":"authenticated"}';
select throws_ok($$ select public.admin_tendencias_resumen(12) $$, '42501', null, 'un asociado no la ve');

select * from finish();
rollback;
