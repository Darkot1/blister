-- ============================================================
-- Un alumno no tiene dos citas a la misma hora, aunque sean con entrenadores distintos.
-- ============================================================
begin;
create extension if not exists pgtap with schema extensions;
select plan(5);

create schema pruebas;
create table pruebas.ids (nombre text primary key, id uuid);

insert into auth.users (id, email, raw_user_meta_data) values
  ('aaaaaaaa-0000-4000-8000-0000000000f1', 'ana@prueba.test',  '{"nombres": "Ana", "apellidos": "Uno"}'),
  ('bbbbbbbb-0000-4000-8000-0000000000f1', 'beto@prueba.test', '{"nombres": "Beto", "apellidos": "Dos"}');

insert into pruebas.ids select 'espacio', organizacion_id
  from public.miembros_organizacion where usuario_id = 'aaaaaaaa-0000-4000-8000-0000000000f1';
-- Beto también entrena en el espacio de Ana.
insert into public.miembros_organizacion (organizacion_id, usuario_id, rol)
values ((select id from pruebas.ids where nombre = 'espacio'), 'bbbbbbbb-0000-4000-8000-0000000000f1', 'entrenador');

insert into public.alumnos (id, organizacion_id, nombres, apellidos) values
  ('aaaaaaaa-0000-4000-8000-0000000000f2', (select id from pruebas.ids where nombre = 'espacio'), 'Caro', 'Prueba'),
  ('aaaaaaaa-0000-4000-8000-0000000000f3', (select id from pruebas.ids where nombre = 'espacio'), 'Dani', 'Prueba');

-- Caro entrena con Ana mañana de 10 a 11.
insert into public.citas (organizacion_id, entrenador_id, alumno_id, inicia_en, termina_en)
values ((select id from pruebas.ids where nombre = 'espacio'), 'aaaaaaaa-0000-4000-8000-0000000000f1',
        'aaaaaaaa-0000-4000-8000-0000000000f2', date_trunc('day', now()) + interval '1 day 10 hours',
        date_trunc('day', now()) + interval '1 day 11 hours');

select throws_ok($$insert into public.citas (organizacion_id, entrenador_id, alumno_id, inicia_en, termina_en)
                   values ((select id from pruebas.ids where nombre = 'espacio'), 'bbbbbbbb-0000-4000-8000-0000000000f1',
                           'aaaaaaaa-0000-4000-8000-0000000000f2', date_trunc('day', now()) + interval '1 day 10 hours 30 minutes',
                           date_trunc('day', now()) + interval '1 day 11 hours 30 minutes')$$,
  '23P01', null, 'Caro no queda con Beto a una hora en que ya entrena con Ana');

select lives_ok($$insert into public.citas (organizacion_id, entrenador_id, alumno_id, inicia_en, termina_en)
                  values ((select id from pruebas.ids where nombre = 'espacio'), 'bbbbbbbb-0000-4000-8000-0000000000f1',
                          'aaaaaaaa-0000-4000-8000-0000000000f2', date_trunc('day', now()) + interval '1 day 11 hours',
                          date_trunc('day', now()) + interval '1 day 12 hours')$$,
  'Una cita que empieza justo cuando termina la otra sí entra');

select lives_ok($$insert into public.citas (organizacion_id, entrenador_id, alumno_id, inicia_en, termina_en)
                  values ((select id from pruebas.ids where nombre = 'espacio'), 'bbbbbbbb-0000-4000-8000-0000000000f1',
                          'aaaaaaaa-0000-4000-8000-0000000000f3', date_trunc('day', now()) + interval '1 day 10 hours',
                          date_trunc('day', now()) + interval '1 day 11 hours')$$,
  'Otro alumno sí puede entrenar a esa hora');

-- Si Caro cancela con Ana, ese horario queda libre para ella.
update public.citas set estado = 'cancelada'
 where alumno_id = 'aaaaaaaa-0000-4000-8000-0000000000f2' and entrenador_id = 'aaaaaaaa-0000-4000-8000-0000000000f1';
select lives_ok($$insert into public.citas (organizacion_id, entrenador_id, alumno_id, inicia_en, termina_en)
                  values ((select id from pruebas.ids where nombre = 'espacio'), 'aaaaaaaa-0000-4000-8000-0000000000f1',
                          'aaaaaaaa-0000-4000-8000-0000000000f2', date_trunc('day', now()) + interval '1 day 9 hours 30 minutes',
                          date_trunc('day', now()) + interval '1 day 10 hours 30 minutes')$$,
  'Una cita cancelada no ocupa el horario del alumno');

-- Y al deshacer la cancelación, el cruce vuelve a frenarse.
select throws_ok($$update public.citas set estado = 'programada'
                    where alumno_id = 'aaaaaaaa-0000-4000-8000-0000000000f2' and estado = 'cancelada'$$,
  '23P01', null, 'No se reactiva una cita que ahora se cruza');

select * from finish();
rollback;
