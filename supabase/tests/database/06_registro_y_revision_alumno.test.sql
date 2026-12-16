-- ============================================================
-- El alumno registra su entreno y su revisión semanal
--   * Solo su cuenta toca lo suyo; otro alumno no puede, ni con el id.
--   * Solo edita sesiones que él empezó y mientras siguen en curso.
--   * Una revisión por semana; el peso entra como medición y se corrige con ella.
--   * El equipo lee las revisiones; nadie las escribe por la API.
-- ============================================================
begin;
create extension if not exists pgtap with schema extensions;
select plan(32);

create schema pruebas;
grant usage on schema pruebas to anon, authenticated;
create table pruebas.ids (nombre text primary key, id uuid);
grant all on pruebas.ids to anon, authenticated;

insert into auth.users (id, email, raw_user_meta_data) values
  ('aaaaaaaa-0000-4000-8000-0000000000ff', 'ana@prueba.test',  '{"nombres": "Ana", "apellidos": "Uno"}'),
  ('bbbbbbbb-0000-4000-8000-0000000000ff', 'beto@prueba.test', '{"nombres": "Beto", "apellidos": "Dos"}'),
  ('cccccccc-0000-4000-8000-0000000000ff', 'caro@prueba.test', '{"nombres": "Caro", "rol": "alumno"}'),
  ('dddddddd-0000-4000-8000-0000000000ff', 'dani@prueba.test', '{"nombres": "Dani", "rol": "alumno"}');

-- Dos alumnos de Ana con cuenta conectada, cada uno con su plan.
insert into public.alumnos (id, organizacion_id, nombres, apellidos)
select v.id, m.organizacion_id, v.nombres, 'Prueba'
  from public.miembros_organizacion m,
       (values ('aaaaaaaa-0000-4000-8000-000000000001'::uuid, 'Caro'),
               ('aaaaaaaa-0000-4000-8000-000000000002'::uuid, 'Dani')) v(id, nombres)
 where m.usuario_id = 'aaaaaaaa-0000-4000-8000-0000000000ff';
-- Como lo hace vincular_alumno(), sin pasar por el enlace (eso ya lo prueba 05).
do $$
begin
  perform set_config('blister.vinculando_alumno', 'si', true);
  update public.alumnos set usuario_id = 'cccccccc-0000-4000-8000-0000000000ff' where id = 'aaaaaaaa-0000-4000-8000-000000000001';
  update public.alumnos set usuario_id = 'dddddddd-0000-4000-8000-0000000000ff' where id = 'aaaaaaaa-0000-4000-8000-000000000002';
  perform set_config('blister.vinculando_alumno', '', true);
end $$;

insert into public.ejercicios (id, nombre, es_global) values ('eeeeeeee-0000-4000-8000-000000000001', 'Sentadilla', true);
insert into public.planes (id, organizacion_id, alumno_id, creado_por, nombre, estado)
select v.plan, a.organizacion_id, a.id, 'aaaaaaaa-0000-4000-8000-0000000000ff', v.nombre, 'activo'
  from public.alumnos a
  join (values ('aaaaaaaa-0000-4000-8000-000000000001'::uuid, 'aaaaaaaa-0000-4000-8000-0000000000a1'::uuid, 'Fuerza Caro'),
               ('aaaaaaaa-0000-4000-8000-000000000002'::uuid, 'aaaaaaaa-0000-4000-8000-0000000000a2'::uuid, 'Fuerza Dani')) v(alumno, plan, nombre)
    on v.alumno = a.id;
insert into public.plan_dias (id, plan_id, nombre, orden) values
  ('aaaaaaaa-0000-4000-8000-0000000000d1', 'aaaaaaaa-0000-4000-8000-0000000000a1', 'Día A', 1),
  ('aaaaaaaa-0000-4000-8000-0000000000d2', 'aaaaaaaa-0000-4000-8000-0000000000a1', 'Día B', 2),
  ('aaaaaaaa-0000-4000-8000-0000000000d3', 'aaaaaaaa-0000-4000-8000-0000000000a2', 'Día X', 1);
insert into public.plan_bloques (id, plan_dia_id, nombre, tipo, orden) values
  ('aaaaaaaa-0000-4000-8000-0000000000b1', 'aaaaaaaa-0000-4000-8000-0000000000d1', 'Principal', 'fuerza', 1),
  ('aaaaaaaa-0000-4000-8000-0000000000b3', 'aaaaaaaa-0000-4000-8000-0000000000d3', 'Principal', 'fuerza', 1);
insert into public.plan_ejercicios (plan_bloque_id, ejercicio_id, orden, series, repeticiones, peso)
values ('aaaaaaaa-0000-4000-8000-0000000000b1', 'eeeeeeee-0000-4000-8000-000000000001', 1, 4, '8', 60),
       ('aaaaaaaa-0000-4000-8000-0000000000b3', 'eeeeeeee-0000-4000-8000-000000000001', 1, 3, '10', 40);

-- ============================================================
-- Caro empieza su entreno de hoy
-- ============================================================
set local role authenticated;
set local request.jwt.claims to '{"sub": "cccccccc-0000-4000-8000-0000000000ff", "role": "authenticated"}';
insert into pruebas.ids values ('caro', public.empezar_mi_entreno('aaaaaaaa-0000-4000-8000-000000000001'));
select is(public.empezar_mi_entreno('aaaaaaaa-0000-4000-8000-000000000001'), (select id from pruebas.ids where nombre = 'caro'),
  'Empezar dos veces retoma la misma sesión');
select is(public.mi_entreno((select id from pruebas.ids where nombre = 'caro')) ->> 'dia', 'Día A',
  'Registra el día que le toca');
select is(jsonb_array_length(public.mi_entreno((select id from pruebas.ids where nombre = 'caro')) #> '{ejercicios,0,series}'), 4,
  'Trae las series del plan');
select is(public.mi_entreno((select id from pruebas.ids where nombre = 'caro')) #>> '{ejercicios,0,prescripcion,repeticiones}', '8',
  'Y lo que pedía el plan');
select is(public.mi_plan_de_hoy() #>> '{0,entreno,estado}', 'en_curso', 'Su plan de hoy dice que el entreno va en curso');
select is_empty('select 1 from public.sesiones', 'No lee la tabla de sesiones');
select is_empty('select 1 from public.sesion_series', 'No lee la tabla de series');

-- Guarda la primera serie.
insert into pruebas.ids
select 'serie1', (public.mi_entreno((select id from pruebas.ids where nombre = 'caro')) #>> '{ejercicios,0,series,0,id}')::uuid;
select lives_ok($$select public.guardar_mi_entreno((select id from pruebas.ids where nombre = 'caro'),
    jsonb_build_array(jsonb_build_object('id', (select id from pruebas.ids where nombre = 'serie1'), 'peso', 62.5, 'repeticiones', 8, 'completada', true)),
    false, null, 'Me costó la última')$$,
  'Guarda peso y repeticiones de una serie');
select throws_ok($$select public.guardar_mi_entreno((select id from pruebas.ids where nombre = 'caro'),
    jsonb_build_array(jsonb_build_object('id', (select id from pruebas.ids where nombre = 'serie1'), 'peso', -5)))$$,
  '22023', null, 'Un peso negativo no entra');
select throws_ok($$select public.guardar_mi_entreno((select id from pruebas.ids where nombre = 'caro'), '{"id": 1}'::jsonb)$$,
  '22023', null, 'Algo que no es una lista no entra');

-- ============================================================
-- Dani no toca lo de Caro
-- ============================================================
set local request.jwt.claims to '{"sub": "dddddddd-0000-4000-8000-0000000000ff", "role": "authenticated"}';
select throws_ok($$select public.mi_entreno((select id from pruebas.ids where nombre = 'caro'))$$,
  '42501', null, 'Otro alumno no ve el entreno de Caro');
select throws_ok($$select public.guardar_mi_entreno((select id from pruebas.ids where nombre = 'caro'), '[]'::jsonb)$$,
  '42501', null, 'Ni lo guarda');
select throws_ok($$select public.empezar_mi_entreno('aaaaaaaa-0000-4000-8000-000000000001')$$,
  '42501', null, 'Ni empieza entrenos por ella');
-- Si el entrenador ya está apuntando el de hoy en persona, Dani no lo toma.
reset role;
insert into public.sesiones (organizacion_id, alumno_id, plan_id, plan_dia_id, programada_para, estado, iniciada_en)
select organizacion_id, alumno_id, id, 'aaaaaaaa-0000-4000-8000-0000000000d3', now(), 'en_curso', now()
  from public.planes where id = 'aaaaaaaa-0000-4000-8000-0000000000a2';
set local role authenticated;
select throws_ok($$select public.empezar_mi_entreno('aaaaaaaa-0000-4000-8000-000000000002')$$,
  'P0001', null, 'No toma un entreno que el entrenador ya está apuntando');
reset role;
delete from public.sesiones where plan_id = 'aaaaaaaa-0000-4000-8000-0000000000a2';
set local role authenticated;
insert into pruebas.ids values ('dani', public.empezar_mi_entreno('aaaaaaaa-0000-4000-8000-000000000002'));
-- Con su propia sesión, una serie de Caro se ignora.
select lives_ok($$select public.guardar_mi_entreno((select id from pruebas.ids where nombre = 'dani'),
    jsonb_build_array(jsonb_build_object('id', (select id from pruebas.ids where nombre = 'serie1'), 'peso', 999, 'repeticiones', 1)))$$,
  'Mandar una serie de otra sesión no falla');
set local request.jwt.claims to '{"sub": "cccccccc-0000-4000-8000-0000000000ff", "role": "authenticated"}';
select is((public.mi_entreno((select id from pruebas.ids where nombre = 'caro')) #>> '{ejercicios,0,series,0,peso}')::numeric, 62.5,
  'Pero la serie de Caro no cambia');

-- ============================================================
-- Caro termina
-- ============================================================
-- Su entreno de hoy tiene cita en el calendario de Ana.
reset role;
insert into public.citas (organizacion_id, entrenador_id, alumno_id, sesion_id, inicia_en, termina_en)
select organizacion_id, 'aaaaaaaa-0000-4000-8000-0000000000ff', alumno_id, id, now(), now() + interval '1 hour'
  from public.sesiones where id = (select id from pruebas.ids where nombre = 'caro');
set local role authenticated;
select lives_ok($$select public.guardar_mi_entreno((select id from pruebas.ids where nombre = 'caro'), '[]'::jsonb, true, 8, 'Bien')$$,
  'Termina el entreno');
select is(public.mi_entreno((select id from pruebas.ids where nombre = 'caro')) ->> 'estado', 'completada', 'Queda completada');
select is(public.mi_entreno((select id from pruebas.ids where nombre = 'caro')) ->> 'comentario', 'Bien', 'Con su comentario');
reset role;
select is((select estado from public.citas where sesion_id = (select id from pruebas.ids where nombre = 'caro')), 'completada',
  'Su cita también queda completada');
set local role authenticated;
select throws_ok($$select public.guardar_mi_entreno((select id from pruebas.ids where nombre = 'caro'), '[]'::jsonb)$$,
  'P0001', null, 'Un entreno cerrado ya no se edita');
select is(public.empezar_mi_entreno('aaaaaaaa-0000-4000-8000-000000000001'), (select id from pruebas.ids where nombre = 'caro'),
  'Empezar otra vez hoy devuelve el que ya hizo');

-- ============================================================
-- Revisión semanal
-- ============================================================
select lives_ok($$select public.guardar_mi_revision('aaaaaaaa-0000-4000-8000-000000000001', 4, 3, 5, 72.5, 'Buena semana')$$,
  'Envía la revisión');
select lives_ok($$select public.guardar_mi_revision('aaaaaaaa-0000-4000-8000-000000000001', 4, 4, 5, 73, null)$$,
  'La corrige en la misma semana');
select is(public.mi_revision_semanal('aaaaaaaa-0000-4000-8000-000000000001') #>> '{revision,alimentacion}', '4',
  'Queda la corrección');
select ok((public.mi_plan_de_hoy() #>> '{0,revision_semana}')::boolean, 'Su plan dice que ya envió la de esta semana');
select throws_ok($$select public.guardar_mi_revision('aaaaaaaa-0000-4000-8000-000000000001', 6, 3, 3)$$,
  '22023', null, 'Fuera de 1 a 5 no entra');

set local request.jwt.claims to '{"sub": "dddddddd-0000-4000-8000-0000000000ff", "role": "authenticated"}';
select throws_ok($$select public.guardar_mi_revision('aaaaaaaa-0000-4000-8000-000000000001', 1, 1, 1)$$,
  '42501', null, 'Otro alumno no envía la revisión de Caro');

-- ============================================================
-- El equipo
-- ============================================================
set local request.jwt.claims to '{"sub": "aaaaaaaa-0000-4000-8000-0000000000ff", "role": "authenticated"}';
select is((select count(*)::int from public.revisiones_semanales), 1, 'Una sola revisión por semana');
select is((select count(*)::int from public.mediciones where alumno_id = 'aaaaaaaa-0000-4000-8000-000000000001' and peso_kg = 73), 1,
  'El peso queda como una sola medición, ya corregida');
select throws_ok($$insert into public.revisiones_semanales (organizacion_id, alumno_id, semana, sueno, alimentacion, energia)
    select organizacion_id, id, date_trunc('week', now())::date, 3, 3, 3 from public.alumnos limit 1$$,
  '42501', null, 'El equipo no escribe revisiones por la API');
set local request.jwt.claims to '{"sub": "bbbbbbbb-0000-4000-8000-0000000000ff", "role": "authenticated"}';
select is_empty('select 1 from public.revisiones_semanales', 'Otro espacio no ve las revisiones');

select * from finish();
rollback;
