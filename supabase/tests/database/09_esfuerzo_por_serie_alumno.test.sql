-- ============================================================
-- Esfuerzo por serie en el registro del alumno
--   * El alumno guarda el esfuerzo de cada serie (1 a 10) y lo vuelve a ver.
--   * Fuera de rango se rechaza; vacío queda sin esfuerzo.
--   * El entrenador lo lee en la serie, como el que registra él.
-- ============================================================
begin;
create extension if not exists pgtap with schema extensions;
select plan(6);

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

set local role authenticated;
set local request.jwt.claims to '{"sub": "cccccccc-0000-4000-8000-0000000000ff", "role": "authenticated"}';
insert into pruebas.ids values ('caro', public.empezar_mi_entreno('aaaaaaaa-0000-4000-8000-000000000001'));
insert into pruebas.ids
select 's' || n, (public.mi_entreno((select id from pruebas.ids where nombre = 'caro')) #>> array['ejercicios', '0', 'series', (n - 1)::text, 'id'])::uuid
  from generate_series(1, 2) n;

select lives_ok($$select public.guardar_mi_entreno((select id from pruebas.ids where nombre = 'caro'),
    jsonb_build_array(
      jsonb_build_object('id', (select id from pruebas.ids where nombre = 's1'), 'peso', 60, 'repeticiones', 8, 'completada', true, 'rpe', 8),
      jsonb_build_object('id', (select id from pruebas.ids where nombre = 's2'), 'peso', 60, 'repeticiones', 8, 'completada', true)))$$,
  'Guarda el esfuerzo de una serie y deja la otra sin él');
select is((public.mi_entreno((select id from pruebas.ids where nombre = 'caro')) #>> '{ejercicios,0,series,0,rpe}')::numeric, 8::numeric,
  'Vuelve a ver el esfuerzo que marcó');
select is(public.mi_entreno((select id from pruebas.ids where nombre = 'caro')) #> '{ejercicios,0,series,1,rpe}', 'null'::jsonb,
  'La serie sin esfuerzo queda vacía');
select throws_ok($$select public.guardar_mi_entreno((select id from pruebas.ids where nombre = 'caro'),
    jsonb_build_array(jsonb_build_object('id', (select id from pruebas.ids where nombre = 's1'), 'peso', 60, 'repeticiones', 8, 'completada', true, 'rpe', 11)))$$,
  '22023', null, 'Un esfuerzo mayor que 10 se rechaza');
select throws_ok($$select public.guardar_mi_entreno((select id from pruebas.ids where nombre = 'caro'),
    jsonb_build_array(jsonb_build_object('id', (select id from pruebas.ids where nombre = 's1'), 'peso', 60, 'repeticiones', 8, 'completada', true, 'rpe', 0)))$$,
  '22023', null, 'Un esfuerzo de 0 se rechaza');

set local request.jwt.claims to '{"sub": "aaaaaaaa-0000-4000-8000-0000000000ff", "role": "authenticated"}';
select is((select rpe from public.sesion_series where id = (select id from pruebas.ids where nombre = 's1')), 8.0,
  'La entrenadora lo ve en la serie');

select * from finish();
rollback;
