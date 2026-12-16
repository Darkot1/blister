-- ============================================================
-- Reservas
--   * El entrenador abre sus horas libres; las franjas no se cruzan y nadie de
--     otro espacio las toca.
--   * La alumna ve solo turnos completos, con 3 horas de anticipación, y reserva uno.
--   * Un turno no se reserva dos veces, hay un máximo de 3 reservas y se cancela
--     hasta 3 horas antes.
-- ============================================================
begin;
create extension if not exists pgtap with schema extensions;
select plan(15);

create schema pruebas;
grant usage on schema pruebas to anon, authenticated;
create table pruebas.ids (nombre text primary key, id uuid);
grant all on pruebas.ids to anon, authenticated;
create table pruebas.turnos (inicia_en timestamptz, entrenador_id uuid);
grant all on pruebas.turnos to anon, authenticated;

insert into auth.users (id, email, raw_user_meta_data) values
  ('aaaaaaaa-0000-4000-8000-0000000000ee', 'ana@prueba.test',  '{"nombres": "Ana", "apellidos": "Uno"}'),
  ('bbbbbbbb-0000-4000-8000-0000000000ee', 'beto@prueba.test', '{"nombres": "Beto", "apellidos": "Dos"}'),
  ('cccccccc-0000-4000-8000-0000000000ee', 'caro@prueba.test', '{"nombres": "Caro", "rol": "alumno"}');

insert into pruebas.ids select 'espacio', organizacion_id
  from public.miembros_organizacion where usuario_id = 'aaaaaaaa-0000-4000-8000-0000000000ee';
update public.organizaciones set zona_horaria = 'UTC' where id = (select id from pruebas.ids where nombre = 'espacio');

insert into public.alumnos (id, organizacion_id, nombres, apellidos)
values ('aaaaaaaa-0000-4000-8000-0000000000e1', (select id from pruebas.ids where nombre = 'espacio'), 'Caro', 'Prueba');
select set_config('blister.vinculando_alumno', 'si', true);
update public.alumnos set usuario_id = 'cccccccc-0000-4000-8000-0000000000ee' where id = 'aaaaaaaa-0000-4000-8000-0000000000e1';

-- Ana tiene Telegram: los avisos de reserva no deben frenar nada.
select vault.create_secret('token-de-prueba', 'telegram_bot_token');
insert into public.conexiones_telegram (usuario_id, chat_id, vinculado_en)
values ('aaaaaaaa-0000-4000-8000-0000000000ee', 654321, now());

-- Ana abre de 6:00 a 8:30, turnos de 60 minutos, todos los días: caben dos turnos (6 y 7).
set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-0000-4000-8000-0000000000ee", "role": "authenticated"}';
insert into public.horarios_reserva (organizacion_id, entrenador_id, dia_semana, desde, hasta, duracion_minutos)
select (select id from pruebas.ids where nombre = 'espacio'), 'aaaaaaaa-0000-4000-8000-0000000000ee', d, '06:00', '08:30', 60
  from generate_series(1, 7) d;
select is((select count(*)::int from public.horarios_reserva), 7, 'Ana abre sus horas de la semana');
select throws_ok($$insert into public.horarios_reserva (organizacion_id, entrenador_id, dia_semana, desde, hasta)
                   values ((select id from pruebas.ids where nombre = 'espacio'), 'aaaaaaaa-0000-4000-8000-0000000000ee', 1, '08:00', '09:00')$$,
  '23P01', null, 'Las franjas de un mismo día no se cruzan');

-- Beto, de otro espacio, no las ve ni abre horas allí.
set local request.jwt.claims to '{"sub": "bbbbbbbb-0000-4000-8000-0000000000ee", "role": "authenticated"}';
select is((select count(*)::int from public.horarios_reserva), 0, 'Otro espacio no ve los horarios');
select throws_ok($$insert into public.horarios_reserva (organizacion_id, entrenador_id, dia_semana, desde, hasta)
                   values ((select id from pruebas.ids where nombre = 'espacio'), 'bbbbbbbb-0000-4000-8000-0000000000ee', 2, '10:00', '11:00')$$,
  '42501', null, 'Otro espacio no abre horas en un espacio ajeno');
select throws_ok($$select public.mis_turnos('aaaaaaaa-0000-4000-8000-0000000000e1')$$,
  '42501', 'No autorizado.', 'Otro usuario no ve los turnos de la alumna');

-- Caro ve los turnos libres desde su app.
set local request.jwt.claims to '{"sub": "cccccccc-0000-4000-8000-0000000000ee", "role": "authenticated"}';
insert into pruebas.turnos
select (t->>'inicia_en')::timestamptz, (t->>'entrenador_id')::uuid
  from jsonb_array_elements(public.mis_turnos('aaaaaaaa-0000-4000-8000-0000000000e1')->'turnos') t;
select ok((select count(*) between 26 and 28 from pruebas.turnos), 'Dos turnos por día durante 14 días');
select is((select array_agg(distinct extract(hour from inicia_en at time zone 'UTC')::int) from pruebas.turnos), array[6, 7],
  'Solo turnos completos dentro de la franja');
select ok((select bool_and(inicia_en >= now() + interval '3 hours') from pruebas.turnos), 'Ningún turno empieza en menos de 3 horas');
select is((select count(*)::int from public.horarios_reserva), 0, 'La alumna no lee los horarios directamente');

-- Reserva el primero; no se puede reservar dos veces.
insert into pruebas.ids
select 'reserva', public.reservar_turno('aaaaaaaa-0000-4000-8000-0000000000e1', entrenador_id, inicia_en)
  from (select * from pruebas.turnos order by inicia_en limit 1) t;
select is(jsonb_array_length(public.mis_turnos('aaaaaaaa-0000-4000-8000-0000000000e1')->'reservas'), 1, 'La reserva queda en su lista');
select throws_ok($$select public.reservar_turno('aaaaaaaa-0000-4000-8000-0000000000e1', entrenador_id, inicia_en)
                     from (select * from pruebas.turnos order by inicia_en limit 1) t$$,
  'P0001', 'Esa hora ya no está libre. Elige otra.', 'Un turno no se reserva dos veces');

-- Dos más llegan al máximo; la cuarta no entra.
-- (El turno se elige antes de reservar: con OFFSET, Postgres evaluaría la función también en las filas que salta).
select public.reservar_turno('aaaaaaaa-0000-4000-8000-0000000000e1', entrenador_id, inicia_en)
  from (select * from pruebas.turnos order by inicia_en offset 1 limit 2) t;
select throws_ok($$select public.reservar_turno('aaaaaaaa-0000-4000-8000-0000000000e1', entrenador_id, inicia_en)
                     from (select * from pruebas.turnos order by inicia_en offset 3 limit 1) t$$,
  'P0001', 'Ya tienes 3 reservas por venir. Cancela una o espera a entrenar.', 'Máximo 3 reservas por venir');

-- Cancela la primera; Beto no puede cancelar las de Caro.
select lives_ok($$select public.cancelar_mi_reserva((select id from pruebas.ids where nombre = 'reserva'))$$, 'La alumna cancela su reserva');
set local request.jwt.claims to '{"sub": "bbbbbbbb-0000-4000-8000-0000000000ee", "role": "authenticated"}';
select throws_ok($$select public.cancelar_mi_reserva(id) from pruebas.ids where nombre = 'reserva'$$,
  'P0002', 'Reserva no encontrada.', 'Otro usuario no cancela reservas ajenas');

-- Una reserva que empieza en 1 hora ya no se cancela desde la app.
reset role;
with x as (
  insert into public.citas (organizacion_id, entrenador_id, alumno_id, inicia_en, termina_en, reservada_por_alumno)
  values ((select id from pruebas.ids where nombre = 'espacio'), 'aaaaaaaa-0000-4000-8000-0000000000ee',
          'aaaaaaaa-0000-4000-8000-0000000000e1', now() + interval '1 hour', now() + interval '2 hours', true)
  returning id)
insert into pruebas.ids select 'pronto', id from x;
set local role authenticated;
set local request.jwt.claims to '{"sub": "cccccccc-0000-4000-8000-0000000000ee", "role": "authenticated"}';
select throws_ok($$select public.cancelar_mi_reserva((select id from pruebas.ids where nombre = 'pronto'))$$,
  'P0001', 'Ya faltan menos de 3 horas. Escríbele a tu entrenador para cancelarla.', 'No se cancela con menos de 3 horas');

select * from finish();
rollback;
