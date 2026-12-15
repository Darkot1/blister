-- ============================================================
-- Ficha de ingreso del alumno
--   * Solo el equipo del alumno genera el enlace; el token no queda en la base.
--   * El visitante entra solo con el secreto del servidor y el token.
--   * Exige las dos autorizaciones; a un menor, los datos del acudiente.
--   * La constancia no se puede editar ni borrar desde la API.
-- ============================================================
begin;
create extension if not exists pgtap with schema extensions;
select plan(29);

create schema pruebas;
grant usage on schema pruebas to anon, authenticated;
create table pruebas.tokens (nombre text primary key, token text);
grant all on pruebas.tokens to anon, authenticated;

insert into auth.users (id, email, raw_user_meta_data) values
  ('aaaaaaaa-0000-4000-8000-0000000000ff', 'ana@prueba.test',  '{"nombres": "Ana", "apellidos": "Uno"}'),
  ('bbbbbbbb-0000-4000-8000-0000000000ff', 'beto@prueba.test', '{"nombres": "Beto", "apellidos": "Dos"}');

-- Alumno adulto sin fecha, alumno menor con fecha, ambos en el espacio de Ana.
insert into public.alumnos (id, organizacion_id, nombres, apellidos)
select v.id, m.organizacion_id, v.nombres, 'Prueba'
  from public.miembros_organizacion m,
       (values ('aaaaaaaa-0000-4000-8000-000000000001'::uuid, 'Adulto'),
               ('aaaaaaaa-0000-4000-8000-000000000002'::uuid, 'Menor')) v(id, nombres)
 where m.usuario_id = 'aaaaaaaa-0000-4000-8000-0000000000ff';
update public.alumnos set fecha_nacimiento = current_date - interval '15 years'
 where id = 'aaaaaaaa-0000-4000-8000-000000000002';
do $$ begin perform vault.create_secret('secreto-de-prueba', 'formulario_secreto'); end $$;

-- ============================================================
-- Beto (otro espacio) no puede generar enlaces para alumnos de Ana
-- ============================================================
set local role authenticated;
set local request.jwt.claims to '{"sub": "bbbbbbbb-0000-4000-8000-0000000000ff", "role": "authenticated"}';
select throws_ok($$select public.crear_enlace_ingreso('aaaaaaaa-0000-4000-8000-000000000001')$$,
  '42501', null, 'Otro espacio no puede generar el enlace de ingreso');
select is_empty('select 1 from public.ingresos_alumno', 'Otro espacio no ve los enlaces');

-- ============================================================
-- Ana genera los enlaces
-- ============================================================
set local request.jwt.claims to '{"sub": "aaaaaaaa-0000-4000-8000-0000000000ff", "role": "authenticated"}';
insert into pruebas.tokens values ('viejo', public.crear_enlace_ingreso('aaaaaaaa-0000-4000-8000-000000000001'));
insert into pruebas.tokens values ('adulto', public.crear_enlace_ingreso('aaaaaaaa-0000-4000-8000-000000000001'));
insert into pruebas.tokens values ('menor', public.crear_enlace_ingreso('aaaaaaaa-0000-4000-8000-000000000002'));

select ok((select token ~ '^[0-9a-f]{48}$' from pruebas.tokens where nombre = 'adulto'), 'El token tiene 48 caracteres hex');
select is((select count(*)::int from public.ingresos_alumno where alumno_id = 'aaaaaaaa-0000-4000-8000-000000000001'
             and estado = 'pendiente'), 1, 'Un enlace nuevo anula el pendiente anterior');
select is_empty($$select 1 from public.ingresos_alumno i join pruebas.tokens t on i.token_hash = t.token$$,
  'En la base no queda el token, solo su hash');
select throws_ok($$update public.ingresos_alumno set estado = 'completado', completado_en = now()$$,
  '42501', null, 'El equipo no puede marcar un enlace como completado a mano');

-- ============================================================
-- Visitante sin sesión
-- ============================================================
reset request.jwt.claims;
set local role anon;
set local request.jwt.claims to '{"role": "anon"}';

select throws_ok($$select public.ver_ingreso_web('adivinado', (select token from pruebas.tokens where nombre = 'adulto'))$$,
  '42501', 'No autorizado.', 'ver_ingreso_web exige el secreto');
select is(public.ver_ingreso_web('secreto-de-prueba', repeat('0', 48)), null, 'Un token inventado no devuelve nada');
select is(public.ver_ingreso_web('secreto-de-prueba', (select token from pruebas.tokens where nombre = 'viejo')) ->> 'estado',
  'anulado', 'El enlace anterior queda anulado');
select is(
  (select array_agg(k order by k) from jsonb_object_keys(
     public.ver_ingreso_web('secreto-de-prueba', (select token from pruebas.tokens where nombre = 'adulto'))) k),
  array['espacio', 'estado', 'menor_de_edad', 'nombre', 'pide_fecha_nacimiento'],
  'ver_ingreso_web solo expone nombre, espacio y estado');
select ok((public.ver_ingreso_web('secreto-de-prueba', (select token from pruebas.tokens where nombre = 'menor')) ->> 'menor_de_edad')::boolean,
  'Avisa que el alumno es menor de edad');
select throws_ok($$select public.crear_enlace_ingreso('aaaaaaaa-0000-4000-8000-000000000001')$$,
  '42501', null, 'anon no genera enlaces');
select throws_ok('select 1 from public.cuestionarios_salud', '42501', null, 'anon no lee los cuestionarios');

-- Errores de validación
select throws_ok(
  $$select public.completar_ingreso_web('secreto-de-prueba', 'h1', (select token from pruebas.tokens where nombre = 'adulto'),
      'c1', '{"dolor_pecho": false}', '', 't1', true, false, false, '1990-01-01', '', '')$$,
  '22023', null, 'Exige aceptar los riesgos');
select throws_ok(
  $$select public.completar_ingreso_web('secreto-de-prueba', 'h1', (select token from pruebas.tokens where nombre = 'adulto'),
      'c1', '{"dolor_pecho": "no"}', '', 't1', true, true, false, '1990-01-01', '', '')$$,
  '22023', null, 'Las respuestas son sí/no');
select throws_ok(
  $$select public.completar_ingreso_web('secreto-de-prueba', 'h1', (select token from pruebas.tokens where nombre = 'adulto'),
      'c1', '{"dolor_pecho": false}', '', 't1', true, true, false, null, '', '')$$,
  '22023', null, 'Pide la fecha de nacimiento si la ficha no la tiene');
select throws_ok(
  $$select public.completar_ingreso_web('secreto-de-prueba', 'h1', (select token from pruebas.tokens where nombre = 'menor'),
      'c1', '{"dolor_pecho": false}', '', 't1', true, true, false, null, '', '')$$,
  '22023', null, 'A un menor le pide los datos del acudiente');
select throws_ok(
  $$select public.completar_ingreso_web('secreto-de-prueba', 'h1', (select token from pruebas.tokens where nombre = 'viejo'),
      'c1', '{"dolor_pecho": false}', '', 't1', true, true, false, '1990-01-01', '', '')$$,
  'P0002', null, 'Un enlace anulado no sirve');

-- Envíos válidos
select lives_ok(
  $$select public.completar_ingreso_web('secreto-de-prueba', 'h1', (select token from pruebas.tokens where nombre = 'adulto'),
      'c1', '{"dolor_pecho": false, "lesion": true}', 'Rodilla derecha', 't1', true, true, false, '1990-01-01', '', '')$$,
  'El adulto completa la ficha');
select throws_ok(
  $$select public.completar_ingreso_web('secreto-de-prueba', 'h1', (select token from pruebas.tokens where nombre = 'adulto'),
      'c1', '{"dolor_pecho": false}', '', 't1', true, true, false, '1990-01-01', '', '')$$,
  '54000', null, 'No se puede enviar dos veces');
select lives_ok(
  $$select public.completar_ingreso_web('secreto-de-prueba', 'h2', (select token from pruebas.tokens where nombre = 'menor'),
      'c1', '{"dolor_pecho": false}', '', 't1', true, true, true, null, 'Laura Prueba', 'Madre')$$,
  'El acudiente completa la ficha del menor');

-- ============================================================
-- Ana ve la constancia y no la puede cambiar
-- ============================================================
reset role;
set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-0000-4000-8000-0000000000ff", "role": "authenticated"}';

select is((select requiere_revision from public.cuestionarios_salud where alumno_id = 'aaaaaaaa-0000-4000-8000-000000000001'),
  true, 'Una respuesta afirmativa marca la ficha para revisión');
select is((select fecha_nacimiento from public.alumnos where id = 'aaaaaaaa-0000-4000-8000-000000000001'),
  '1990-01-01'::date, 'La fecha de nacimiento pasa a la ficha del alumno');
select is(
  (select array_agg(tipo || ':' || aceptado || ':' || otorgada_por order by tipo) from public.aceptaciones_alumno
    where alumno_id = 'aaaaaaaa-0000-4000-8000-000000000002'),
  array['datos_salud:true:acudiente', 'fotos_progreso:true:acudiente', 'riesgos_ejercicio:true:acudiente'],
  'Quedan las tres constancias del menor, dadas por el acudiente');
select throws_ok($$update public.aceptaciones_alumno set aceptado = false$$, '42501', null, 'La constancia no se edita');
select throws_ok($$delete from public.cuestionarios_salud$$, '42501', null, 'El cuestionario no se borra');

-- Fotos de progreso: el adulto dijo que no, el acudiente del menor dijo que sí.
select throws_ok(
  $$insert into public.fotos_progreso (alumno_id, ruta_storage, categoria) values ('aaaaaaaa-0000-4000-8000-000000000001', 'x/a.jpg', 'frente')$$,
  '42501', null, 'No se guarda una foto de un alumno que no autorizó fotos');
select lives_ok(
  $$insert into public.fotos_progreso (alumno_id, ruta_storage, categoria) values ('aaaaaaaa-0000-4000-8000-000000000002', 'x/b.jpg', 'frente')$$,
  'Sí se guarda la foto de un alumno que autorizó fotos');

-- Sin ficha de ingreso no hay rechazo: los alumnos de antes siguen como estaban.
reset role;
insert into public.alumnos (id, organizacion_id, nombres, apellidos)
select 'aaaaaaaa-0000-4000-8000-000000000003', organizacion_id, 'Antiguo', 'Prueba' from public.alumnos where id = 'aaaaaaaa-0000-4000-8000-000000000001';
select ok(not public.fotos_rechazadas('aaaaaaaa-0000-4000-8000-000000000003'), 'Sin ficha de ingreso las fotos no quedan bloqueadas');

select * from finish();
rollback;
