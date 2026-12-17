-- ============================================================
-- App del alumno: cambiar a un ejercicio equivalente y ver su progreso
--   * Equivalentes: mismo tipo, mismo objetivo, de su espacio o globales, sin cargar una lesión.
--   * Cambiar solo a un equivalente, solo en su entreno en curso y antes de marcar series.
--   * Al cambiar, el peso del plan se borra; al volver, se recupera.
--   * El entrenador ve qué cambió. mi_progreso solo con la cuenta del alumno.
-- ============================================================
begin;
create extension if not exists pgtap with schema extensions;
select plan(19);

create schema pruebas;
grant usage on schema pruebas to anon, authenticated;
create table pruebas.ids (nombre text primary key, id uuid);
grant all on pruebas.ids to anon, authenticated;

insert into auth.users (id, email, raw_user_meta_data) values
  ('aaaaaaaa-0000-4000-8000-0000000000ff', 'ana@prueba.test',  '{"nombres": "Ana", "apellidos": "Uno"}'),
  ('bbbbbbbb-0000-4000-8000-0000000000ff', 'beto@prueba.test', '{"nombres": "Beto", "apellidos": "Dos"}'),
  ('cccccccc-0000-4000-8000-0000000000ff', 'caro@prueba.test', '{"nombres": "Caro", "rol": "alumno"}'),
  ('dddddddd-0000-4000-8000-0000000000ff', 'dani@prueba.test', '{"nombres": "Dani", "rol": "alumno"}');

insert into public.alumnos (id, organizacion_id, nombres, apellidos)
select v.id, m.organizacion_id, v.nombres, 'Prueba'
  from public.miembros_organizacion m,
       (values ('aaaaaaaa-0000-4000-8000-000000000001'::uuid, 'Caro'),
               ('aaaaaaaa-0000-4000-8000-000000000002'::uuid, 'Dani')) v(id, nombres)
 where m.usuario_id = 'aaaaaaaa-0000-4000-8000-0000000000ff';
do $$
begin
  perform set_config('blister.vinculando_alumno', 'si', true);
  update public.alumnos set usuario_id = 'cccccccc-0000-4000-8000-0000000000ff' where id = 'aaaaaaaa-0000-4000-8000-000000000001';
  update public.alumnos set usuario_id = 'dddddddd-0000-4000-8000-0000000000ff' where id = 'aaaaaaaa-0000-4000-8000-000000000002';
  perform set_config('blister.vinculando_alumno', '', true);
end $$;

-- Ejercicios propios del espacio de Ana (y uno del de Beto), con sus músculos.
insert into public.ejercicios (id, organizacion_id, creado_por, nombre, tipo, es_global)
select v.id, m.organizacion_id, m.usuario_id, v.nombre, v.tipo, false
  from public.miembros_organizacion m
  join (values ('aaaaaaaa-0000-4000-8000-0000000000ff'::uuid, 'eeeeeeee-0000-4000-8000-000000000001'::uuid, 'Press prueba', 'fuerza'),
               ('aaaaaaaa-0000-4000-8000-0000000000ff', 'eeeeeeee-0000-4000-8000-000000000002', 'Press mancuerna prueba', 'fuerza'),
               ('aaaaaaaa-0000-4000-8000-0000000000ff', 'eeeeeeee-0000-4000-8000-000000000003', 'Remo prueba', 'fuerza'),
               ('aaaaaaaa-0000-4000-8000-0000000000ff', 'eeeeeeee-0000-4000-8000-000000000005', 'Fondos prueba', 'fuerza'),
               ('aaaaaaaa-0000-4000-8000-0000000000ff', 'eeeeeeee-0000-4000-8000-000000000007', 'Apertura movilidad prueba', 'movilidad'),
               ('bbbbbbbb-0000-4000-8000-0000000000ff', 'eeeeeeee-0000-4000-8000-000000000006', 'Press de Beto prueba', 'fuerza'))
       v(dueno, id, nombre, tipo) on v.dueno = m.usuario_id;
insert into public.ejercicios_musculos (ejercicio_id, musculo_id, rol)
select v.ejercicio::uuid, mu.id, v.rol
  from (values ('eeeeeeee-0000-4000-8000-000000000001', 'pectoral_esternal', 'principal'),
               ('eeeeeeee-0000-4000-8000-000000000001', 'triceps_braquial', 'secundario'),
               ('eeeeeeee-0000-4000-8000-000000000001', 'deltoides_anterior', 'secundario'),
               ('eeeeeeee-0000-4000-8000-000000000002', 'pectoral_esternal', 'principal'),
               ('eeeeeeee-0000-4000-8000-000000000002', 'triceps_braquial', 'secundario'),
               ('eeeeeeee-0000-4000-8000-000000000002', 'deltoides_anterior', 'secundario'),
               ('eeeeeeee-0000-4000-8000-000000000003', 'dorsal_ancho', 'principal'),
               ('eeeeeeee-0000-4000-8000-000000000005', 'pectoral_esternal', 'principal'),
               ('eeeeeeee-0000-4000-8000-000000000005', 'triceps_braquial', 'secundario'),
               ('eeeeeeee-0000-4000-8000-000000000005', 'deltoides_anterior', 'secundario'),
               ('eeeeeeee-0000-4000-8000-000000000005', 'manguito_rotador', 'estabilizador'),
               ('eeeeeeee-0000-4000-8000-000000000006', 'pectoral_esternal', 'principal'),
               ('eeeeeeee-0000-4000-8000-000000000007', 'pectoral_esternal', 'principal')) v(ejercicio, musculo, rol)
  join public.musculos mu on mu.slug = v.musculo;

insert into public.planes (id, organizacion_id, alumno_id, creado_por, nombre, estado)
select 'aaaaaaaa-0000-4000-8000-0000000000a1', a.organizacion_id, a.id, 'aaaaaaaa-0000-4000-8000-0000000000ff', 'Fuerza Caro', 'activo'
  from public.alumnos a where a.id = 'aaaaaaaa-0000-4000-8000-000000000001';
insert into public.plan_dias (id, plan_id, nombre, orden) values
  ('aaaaaaaa-0000-4000-8000-0000000000d1', 'aaaaaaaa-0000-4000-8000-0000000000a1', 'Día A', 1);
insert into public.plan_bloques (id, plan_dia_id, nombre, tipo, orden) values
  ('aaaaaaaa-0000-4000-8000-0000000000b1', 'aaaaaaaa-0000-4000-8000-0000000000d1', 'Principal', 'fuerza', 1);
insert into public.plan_ejercicios (plan_bloque_id, ejercicio_id, orden, series, repeticiones, peso)
values ('aaaaaaaa-0000-4000-8000-0000000000b1', 'eeeeeeee-0000-4000-8000-000000000001', 1, 2, '8', 60);

create function pruebas.equivalentes() returns text[] language sql as $$
  select array(select x->>'nombre' from jsonb_array_elements(
    public.mi_entreno((select id from pruebas.ids where nombre = 'sesion')) #> '{ejercicios,0,equivalentes}') x)
$$;
grant execute on function pruebas.equivalentes() to authenticated;

-- Caro empieza su entreno.
set local role authenticated;
set local request.jwt.claims to '{"sub": "cccccccc-0000-4000-8000-0000000000ff", "role": "authenticated"}';
insert into pruebas.ids values ('sesion', public.empezar_mi_entreno('aaaaaaaa-0000-4000-8000-000000000001'));
insert into pruebas.ids values ('fila', (public.mi_entreno((select id from pruebas.ids where nombre = 'sesion')) #>> '{ejercicios,0,id}')::uuid);

select ok('Press mancuerna prueba' = any(pruebas.equivalentes()), 'Sugiere un ejercicio del mismo músculo y tipo');
select ok(not ('Remo prueba' = any(pruebas.equivalentes())), 'No sugiere uno de otro músculo');
select ok(not ('Apertura movilidad prueba' = any(pruebas.equivalentes())), 'No sugiere uno de otro tipo');
select ok(not ('Press de Beto prueba' = any(pruebas.equivalentes())), 'No sugiere ejercicios privados de otro espacio');
select ok('Fondos prueba' = any(pruebas.equivalentes()), 'Sin lesiones, sugiere uno que carga el hombro');

-- Con una lesión de hombro, deja fuera lo que carga músculos del hombro que el original no cargaba.
reset role;
insert into public.condiciones_alumno (alumno_id, tipo, articulacion_id, descripcion)
select 'aaaaaaaa-0000-4000-8000-000000000001', 'lesion', a.id, 'Molestia en el hombro' from public.articulaciones a where a.slug = 'hombro';
set local role authenticated;
select ok(not ('Fondos prueba' = any(pruebas.equivalentes())), 'Con lesión de hombro, no sugiere uno que carga más el hombro');
select ok('Press mancuerna prueba' = any(pruebas.equivalentes()), 'Sigue sugiriendo el que carga lo mismo que el original');

select throws_ok($$select public.cambiar_mi_ejercicio((select id from pruebas.ids where nombre = 'fila'), 'eeeeeeee-0000-4000-8000-000000000003')$$,
  'P0001', null, 'No deja cambiar a un ejercicio que no es equivalente');

-- Dani no puede tocar el entreno de Caro.
set local request.jwt.claims to '{"sub": "dddddddd-0000-4000-8000-0000000000ff", "role": "authenticated"}';
select throws_ok($$select public.cambiar_mi_ejercicio((select id from pruebas.ids where nombre = 'fila'), 'eeeeeeee-0000-4000-8000-000000000002')$$,
  '42501', null, 'Otro alumno no puede cambiar ejercicios de este entreno');
select throws_ok($$select public.mi_progreso('aaaaaaaa-0000-4000-8000-000000000001')$$,
  '42501', null, 'Otro alumno no puede ver este progreso');

set local request.jwt.claims to '{"sub": "cccccccc-0000-4000-8000-0000000000ff", "role": "authenticated"}';
select lives_ok($$select public.cambiar_mi_ejercicio((select id from pruebas.ids where nombre = 'fila'), 'eeeeeeee-0000-4000-8000-000000000002')$$,
  'Cambia a un equivalente');
select is(public.mi_entreno((select id from pruebas.ids where nombre = 'sesion')) #>> '{ejercicios,0,cambiado_de}', 'Press prueba',
  'El entreno dice qué ejercicio del plan cambió');
select is(public.mi_entreno((select id from pruebas.ids where nombre = 'sesion')) #> '{ejercicios,0,series,0,peso}', 'null'::jsonb,
  'El peso del plan se borra: era para el otro ejercicio');
select is(public.mi_entreno((select id from pruebas.ids where nombre = 'sesion')) #>> '{ejercicios,0,equivalentes,0,nombre}', 'Press prueba',
  'La primera opción es volver al del plan');

select lives_ok($$select public.cambiar_mi_ejercicio((select id from pruebas.ids where nombre = 'fila'), 'eeeeeeee-0000-4000-8000-000000000001')$$,
  'Vuelve al ejercicio del plan');
select is((public.mi_entreno((select id from pruebas.ids where nombre = 'sesion')) #>> '{ejercicios,0,series,0,peso}')::numeric, 60::numeric,
  'Al volver, recupera el peso del plan');

-- Cambia otra vez, marca una serie y termina: ya no se puede cambiar.
select public.cambiar_mi_ejercicio((select id from pruebas.ids where nombre = 'fila'), 'eeeeeeee-0000-4000-8000-000000000002');
select public.guardar_mi_entreno((select id from pruebas.ids where nombre = 'sesion'),
  jsonb_build_array(jsonb_build_object('id',
    (public.mi_entreno((select id from pruebas.ids where nombre = 'sesion')) #>> '{ejercicios,0,series,0,id}')::uuid,
    'peso', 22.5, 'repeticiones', 10, 'completada', true)));
select throws_ok($$select public.cambiar_mi_ejercicio((select id from pruebas.ids where nombre = 'fila'), 'eeeeeeee-0000-4000-8000-000000000001')$$,
  'P0001', null, 'Con series marcadas ya no se cambia');
select public.guardar_mi_entreno((select id from pruebas.ids where nombre = 'sesion'), '[]'::jsonb, true);

select is((public.mi_progreso('aaaaaaaa-0000-4000-8000-000000000001') #>> '{filas,0,ejercicio}'), 'Press mancuerna prueba',
  'Su progreso trae lo que hizo, con el ejercicio que usó');

-- La entrenadora ve el cambio en la sesión.
set local request.jwt.claims to '{"sub": "aaaaaaaa-0000-4000-8000-0000000000ff", "role": "authenticated"}';
select is((select cambiado_de from public.sesion_ejercicios where id = (select id from pruebas.ids where nombre = 'fila')),
  'eeeeeeee-0000-4000-8000-000000000001'::uuid, 'La entrenadora ve qué ejercicio del plan cambió');

select * from finish();
rollback;
