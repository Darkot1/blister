-- ============================================================
-- Guardar el horario de reservas de una vez (guardar_mi_horario)
--   * El entrenador reemplaza todas sus franjas en una sola llamada.
--   * Si una franja no es válida (se cruza, no cabe un turno), no cambia nada.
--   * Solo toca las franjas de quien llama; otro espacio, una alumna o un
--     visitante sin sesión no abren ni borran horas.
-- ============================================================
begin;
create extension if not exists pgtap with schema extensions;
select plan(10);

create schema pruebas;
grant usage on schema pruebas to anon, authenticated;
create table pruebas.ids (nombre text primary key, id uuid);
grant all on pruebas.ids to anon, authenticated;

insert into auth.users (id, email, raw_user_meta_data) values
  ('aaaaaaaa-0000-4000-8000-0000000000f1', 'ana@prueba.test',  '{"nombres": "Ana", "apellidos": "Uno"}'),
  ('bbbbbbbb-0000-4000-8000-0000000000f1', 'beto@prueba.test', '{"nombres": "Beto", "apellidos": "Dos"}'),
  ('cccccccc-0000-4000-8000-0000000000f1', 'caro@prueba.test', '{"nombres": "Caro", "rol": "alumno"}');

insert into pruebas.ids select 'espacio', organizacion_id
  from public.miembros_organizacion where usuario_id = 'aaaaaaaa-0000-4000-8000-0000000000f1';

set local role authenticated;

-- Ana guarda lunes y martes de 6 a 10 en turnos de 60 minutos.
set local request.jwt.claims to '{"sub": "aaaaaaaa-0000-4000-8000-0000000000f1", "role": "authenticated"}';
select lives_ok($$select public.guardar_mi_horario((select id from pruebas.ids where nombre = 'espacio'),
  '[{"dia_semana": 1, "desde": "06:00", "hasta": "10:00", "duracion_minutos": 60},
    {"dia_semana": 2, "desde": "06:00", "hasta": "10:00", "duracion_minutos": 60}]')$$,
  'El entrenador guarda su horario');
select is((select count(*)::int from public.horarios_reserva), 2, 'Quedan sus dos franjas');

-- Al volver a guardar, el horario nuevo reemplaza al anterior.
select public.guardar_mi_horario((select id from pruebas.ids where nombre = 'espacio'),
  '[{"dia_semana": 3, "desde": "17:00", "hasta": "19:30", "duracion_minutos": 45},
    {"dia_semana": 3, "desde": "06:00", "hasta": "07:00", "duracion_minutos": 45}]');
select is((select array_agg(dia_semana::text || ' ' || desde::text order by desde) from public.horarios_reserva),
  array['3 06:00:00', '3 17:00:00'], 'El horario nuevo reemplaza al anterior');

-- Una franja que se cruza no deja nada a medias.
select throws_ok($$select public.guardar_mi_horario((select id from pruebas.ids where nombre = 'espacio'),
  '[{"dia_semana": 5, "desde": "06:00", "hasta": "08:00", "duracion_minutos": 60},
    {"dia_semana": 5, "desde": "07:00", "hasta": "09:00", "duracion_minutos": 60}]')$$,
  '23P01', null, 'Dos franjas que se cruzan se rechazan');
select is((select count(*)::int from public.horarios_reserva), 2, 'Tras el error, el horario anterior sigue igual');

-- Una franja donde no cabe un turno tampoco entra.
select throws_ok($$select public.guardar_mi_horario((select id from pruebas.ids where nombre = 'espacio'),
  '[{"dia_semana": 1, "desde": "06:00", "hasta": "06:30", "duracion_minutos": 60}]')$$,
  '23514', null, 'No se guarda una franja donde no cabe un turno');

-- Beto, de otro espacio, no abre horas allí ni borra las de Ana.
set local request.jwt.claims to '{"sub": "bbbbbbbb-0000-4000-8000-0000000000f1", "role": "authenticated"}';
select throws_ok($$select public.guardar_mi_horario((select id from pruebas.ids where nombre = 'espacio'),
  '[{"dia_semana": 1, "desde": "06:00", "hasta": "07:00", "duracion_minutos": 60}]')$$,
  '42501', null, 'Otro espacio no abre horas en un espacio ajeno');
select public.guardar_mi_horario((select id from pruebas.ids where nombre = 'espacio'), '[]');

-- La alumna tampoco abre horas.
set local request.jwt.claims to '{"sub": "cccccccc-0000-4000-8000-0000000000f1", "role": "authenticated"}';
select throws_ok($$select public.guardar_mi_horario((select id from pruebas.ids where nombre = 'espacio'),
  '[{"dia_semana": 1, "desde": "06:00", "hasta": "07:00", "duracion_minutos": 60}]')$$,
  '42501', null, 'Una alumna no abre horas');

set local request.jwt.claims to '{"sub": "aaaaaaaa-0000-4000-8000-0000000000f1", "role": "authenticated"}';
select is((select count(*)::int from public.horarios_reserva), 2, 'Nadie más borró las franjas de Ana');

-- Un visitante sin sesión no puede llamarla.
reset role;
select ok(not has_function_privilege('anon', 'public.guardar_mi_horario(uuid, jsonb)', 'execute'),
  'anon no ejecuta guardar_mi_horario');

select * from finish();
rollback;
