-- ============================================================
-- Cuotas
--   * Solo el equipo del espacio ve y anota las cuotas de sus alumnos.
--   * Registrar un pago puede dejar creada la del mes siguiente; no se paga dos veces.
--   * El alumno con la app ve sus cuotas pendientes.
--   * El recordatorio por Telegram llega una sola vez por cuota y no pasa del largo que acepta
--     Telegram: las que no caben salen en el aviso siguiente.
-- ============================================================
begin;
create extension if not exists pgtap with schema extensions;
select plan(20);

create schema pruebas;
grant usage on schema pruebas to anon, authenticated;
create table pruebas.ids (nombre text primary key, id uuid);
grant all on pruebas.ids to anon, authenticated;

insert into auth.users (id, email, raw_user_meta_data) values
  ('aaaaaaaa-0000-4000-8000-0000000000ff', 'ana@prueba.test',  '{"nombres": "Ana", "apellidos": "Uno"}'),
  ('bbbbbbbb-0000-4000-8000-0000000000ff', 'beto@prueba.test', '{"nombres": "Beto", "apellidos": "Dos"}'),
  ('cccccccc-0000-4000-8000-0000000000ff', 'caro@prueba.test', '{"nombres": "Caro", "rol": "alumno"}');

-- El espacio de Ana, en una zona donde ahora es de día (el aviso solo sale de 9 a. m. a 9 p. m.).
update public.organizaciones o
   set zona_horaria = (select name from pg_timezone_names
                        where extract(hour from now() at time zone name) between 10 and 19
                        order by name limit 1)
 where o.id = (select organizacion_id from public.miembros_organizacion where usuario_id = 'aaaaaaaa-0000-4000-8000-0000000000ff');

insert into public.alumnos (id, organizacion_id, nombres, apellidos)
select 'aaaaaaaa-0000-4000-8000-000000000001', organizacion_id, 'Caro', 'Prueba'
  from public.miembros_organizacion where usuario_id = 'aaaaaaaa-0000-4000-8000-0000000000ff';
select set_config('blister.vinculando_alumno', 'si', true);
update public.alumnos set usuario_id = 'cccccccc-0000-4000-8000-0000000000ff' where id = 'aaaaaaaa-0000-4000-8000-000000000001';

-- Ana anota tres cuotas de Caro: vence hoy, vence mañana y vence en 10 días.
set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-0000-4000-8000-0000000000ff", "role": "authenticated"}';
insert into public.cuotas (organizacion_id, alumno_id, concepto, monto, vence_el)
select a.organizacion_id, a.id, v.concepto, 120000, (now() at time zone o.zona_horaria)::date + v.dias
  from public.alumnos a join public.organizaciones o on o.id = a.organizacion_id,
       (values ('Hoy', 0), ('Mañana', 1), ('Lejos', 10)) v(concepto, dias)
 where a.id = 'aaaaaaaa-0000-4000-8000-000000000001';
insert into pruebas.ids select concepto, id from public.cuotas;
insert into pruebas.ids select 'espacio', organizacion_id from public.alumnos where id = 'aaaaaaaa-0000-4000-8000-000000000001';
select is((select count(*)::int from public.cuotas), 3, 'Ana ve las cuotas de su alumna');

-- Beto, de otro espacio, no las ve, no anota ni paga.
set local request.jwt.claims to '{"sub": "bbbbbbbb-0000-4000-8000-0000000000ff", "role": "authenticated"}';
select is((select count(*)::int from public.cuotas), 0, 'Otro espacio no ve las cuotas');
select throws_ok($$insert into public.cuotas (organizacion_id, alumno_id, concepto, monto, vence_el)
                   values ((select id from pruebas.ids where nombre = 'espacio'), 'aaaaaaaa-0000-4000-8000-000000000001', 'Intruso', 1, current_date)$$,
  '42501', null, 'Otro espacio no anota cuotas a alumnos ajenos');
select throws_ok($$select public.registrar_pago_cuota((select id from pruebas.ids where nombre = 'Lejos'))$$,
  'P0002', 'Cuota no encontrada.', 'Otro espacio no registra pagos ajenos');

-- Ana registra el pago de la lejana y deja creada la del mes siguiente.
set local request.jwt.claims to '{"sub": "aaaaaaaa-0000-4000-8000-0000000000ff", "role": "authenticated"}';
select isnt(public.registrar_pago_cuota((select id from pruebas.ids where nombre = 'Lejos'), 'transferencia', true), null,
  'El pago crea la cuota siguiente');
select is((select metodo from public.cuotas where id = (select id from pruebas.ids where nombre = 'Lejos')), 'transferencia',
  'La cuota queda pagada con su método');
select is((select vence_el from public.cuotas where concepto = 'Lejos' and pagada_en is null),
          (select (vence_el + interval '1 month')::date from public.cuotas where id = (select id from pruebas.ids where nombre = 'Lejos')),
  'La siguiente vence un mes después');
select throws_ok($$select public.registrar_pago_cuota((select id from pruebas.ids where nombre = 'Lejos'))$$,
  'P0001', 'Esta cuota ya está pagada.', 'No se paga dos veces');
select throws_ok($$update public.cuotas set alumno_id = gen_random_uuid() where concepto = 'Hoy'$$,
  '42501', null, 'Una cuota no pasa a otro alumno');

-- Caro, desde su app, ve sus tres cuotas pendientes (hoy, mañana y la del mes siguiente).
set local request.jwt.claims to '{"sub": "cccccccc-0000-4000-8000-0000000000ff", "role": "authenticated"}';
select is(jsonb_array_length(public.mis_cuotas()), 3, 'La alumna ve sus cuotas pendientes');
select is((select count(*)::int from public.cuotas), 0, 'La alumna no lee la tabla directamente');

-- Recordatorio: Ana tiene Telegram; sale un mensaje con hoy y mañana, y no se repite.
reset role;
select vault.create_secret('token-de-prueba', 'telegram_bot_token');
insert into public.conexiones_telegram (usuario_id, chat_id, vinculado_en)
values ('aaaaaaaa-0000-4000-8000-0000000000ff', 123456, now());
select is(public.avisar_cuotas_telegram(), 1, 'Sale un recordatorio para la entrenadora');
select is((select array_agg(tipo order by tipo) from public.avisos_telegram_cuotas), array['antes', 'hoy'],
  'Quedan anotadas la de hoy y la de mañana');
select is(public.avisar_cuotas_telegram(), 0, 'El recordatorio no se repite');

-- Muchas cuotas para mañana: el mensaje se corta antes del límite, solo se anotan las que
-- entraron y las demás salen en el aviso siguiente.
insert into public.cuotas (organizacion_id, alumno_id, concepto, monto, vence_el)
select a.organizacion_id, a.id, 'Mensualidad ' || lpad(g::text, 2, '0') || ' ' || repeat('x', 60), 120000,
       (now() at time zone o.zona_horaria)::date + 1
  from public.alumnos a join public.organizaciones o on o.id = a.organizacion_id,
       generate_series(1, 60) g
 where a.id = 'aaaaaaaa-0000-4000-8000-000000000001';
select is(public.avisar_cuotas_telegram(), 1, 'Sale un aviso con las que caben');
select ok((select count(*) from public.avisos_telegram_cuotas) between 3 and 61,
  'Solo se anotan las que entraron en el mensaje');
select is(public.avisar_cuotas_telegram(), 1, 'El aviso siguiente trae más');
select is(public.avisar_cuotas_telegram(), 1, 'Y el siguiente, las que faltaban');
select is((select count(*)::int from public.avisos_telegram_cuotas), 62, 'Al final todas quedan avisadas');
select is(public.avisar_cuotas_telegram(), 0, 'Y no se repiten');

select * from finish();
rollback;
