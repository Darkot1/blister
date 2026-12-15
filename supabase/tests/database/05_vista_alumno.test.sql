-- ============================================================
-- Vista del alumno
--   * Una cuenta de alumno no recibe espacio de trabajo propio.
--   * Solo el equipo del alumno genera el enlace; el token no queda en la base.
--   * El equipo no puede apuntar un alumno a la cuenta de otra persona.
--   * El enlace sirve una vez; el alumno ve solo su plan y no lee las tablas.
-- ============================================================
begin;
create extension if not exists pgtap with schema extensions;
select plan(31);

create schema pruebas;
grant usage on schema pruebas to anon, authenticated;
create table pruebas.tokens (nombre text primary key, token text);
grant all on pruebas.tokens to anon, authenticated;

insert into auth.users (id, email, raw_user_meta_data) values
  ('aaaaaaaa-0000-4000-8000-0000000000ff', 'ana@prueba.test',  '{"nombres": "Ana", "apellidos": "Uno"}'),
  ('bbbbbbbb-0000-4000-8000-0000000000ff', 'beto@prueba.test', '{"nombres": "Beto", "apellidos": "Dos"}'),
  ('cccccccc-0000-4000-8000-0000000000ff', 'caro@prueba.test', '{"nombres": "Caro", "rol": "alumno"}'),
  ('dddddddd-0000-4000-8000-0000000000ff', 'dani@prueba.test', '{"nombres": "Dani", "rol": "alumno"}');

select is((select count(*)::int from public.miembros_organizacion
            where usuario_id in ('cccccccc-0000-4000-8000-0000000000ff', 'dddddddd-0000-4000-8000-0000000000ff')),
  0, 'Una cuenta de alumno no recibe espacio de trabajo propio');
select ok(exists (select 1 from public.perfiles where id = 'cccccccc-0000-4000-8000-0000000000ff'),
  'Una cuenta de alumno sí tiene perfil');
select is((select count(*)::int from public.miembros_organizacion where usuario_id = 'aaaaaaaa-0000-4000-8000-0000000000ff'),
  1, 'Una cuenta de entrenador sigue recibiendo su espacio');

-- Dos alumnos de Ana, cada uno con su plan activo.
insert into public.alumnos (id, organizacion_id, nombres, apellidos)
select v.id, m.organizacion_id, v.nombres, 'Prueba'
  from public.miembros_organizacion m,
       (values ('aaaaaaaa-0000-4000-8000-000000000001'::uuid, 'Caro'),
               ('aaaaaaaa-0000-4000-8000-000000000002'::uuid, 'Dani')) v(id, nombres)
 where m.usuario_id = 'aaaaaaaa-0000-4000-8000-0000000000ff';
insert into public.ejercicios (id, nombre, es_global, video_url, instrucciones)
values ('eeeeeeee-0000-4000-8000-000000000001', 'Sentadilla', true, 'https://video.test/sentadilla', 'Espalda neutra.');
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
  ('aaaaaaaa-0000-4000-8000-0000000000b1', 'aaaaaaaa-0000-4000-8000-0000000000d1', 'Principal', 'fuerza', 1);
insert into public.plan_ejercicios (plan_bloque_id, ejercicio_id, orden, series, repeticiones)
values ('aaaaaaaa-0000-4000-8000-0000000000b1', 'eeeeeeee-0000-4000-8000-000000000001', 1, 4, '8');

-- ============================================================
-- Beto (otro espacio) no puede generar enlaces para alumnos de Ana
-- ============================================================
set local role authenticated;
set local request.jwt.claims to '{"sub": "bbbbbbbb-0000-4000-8000-0000000000ff", "role": "authenticated"}';
select throws_ok($$select public.crear_enlace_acceso_alumno('aaaaaaaa-0000-4000-8000-000000000001')$$,
  '42501', null, 'Otro espacio no puede generar el enlace de acceso');

-- ============================================================
-- Ana genera los enlaces
-- ============================================================
set local request.jwt.claims to '{"sub": "aaaaaaaa-0000-4000-8000-0000000000ff", "role": "authenticated"}';
insert into pruebas.tokens values ('viejo', public.crear_enlace_acceso_alumno('aaaaaaaa-0000-4000-8000-000000000001'));
insert into pruebas.tokens values ('caro', public.crear_enlace_acceso_alumno('aaaaaaaa-0000-4000-8000-000000000001'));
insert into pruebas.tokens values ('dani', public.crear_enlace_acceso_alumno('aaaaaaaa-0000-4000-8000-000000000002'));

select ok((select token ~ '^[0-9a-f]{48}$' from pruebas.tokens where nombre = 'caro'), 'El token tiene 48 caracteres hex');
select is((select count(*)::int from public.accesos_alumno where alumno_id = 'aaaaaaaa-0000-4000-8000-000000000001'
             and estado = 'pendiente'), 1, 'Un enlace nuevo anula el pendiente anterior');
select is_empty($$select 1 from public.accesos_alumno a join pruebas.tokens t on a.token_hash = t.token$$,
  'En la base no queda el token, solo su hash');
select throws_ok($$update public.accesos_alumno set estado = 'usado', usado_en = now()$$,
  '42501', null, 'El equipo no puede marcar un enlace como usado a mano');
select throws_ok(
  $$update public.alumnos set usuario_id = 'cccccccc-0000-4000-8000-0000000000ff' where id = 'aaaaaaaa-0000-4000-8000-000000000001'$$,
  '42501', null, 'El equipo no puede apuntar un alumno a la cuenta de otra persona');
select throws_ok(
  $$insert into public.alumnos (organizacion_id, nombres, apellidos, usuario_id)
    select organizacion_id, 'Colado', 'Prueba', 'cccccccc-0000-4000-8000-0000000000ff' from public.alumnos limit 1$$,
  '42501', null, 'Tampoco al crear un alumno');

-- ============================================================
-- Caro, con su cuenta de alumno
-- ============================================================
set local request.jwt.claims to '{"sub": "cccccccc-0000-4000-8000-0000000000ff", "role": "authenticated"}';
select is(public.mi_plan_de_hoy(), '[]'::jsonb, 'Sin conectar, no ve ningún plan');
select throws_ok($$select public.vincular_alumno((select token from pruebas.tokens where nombre = 'viejo'))$$,
  'P0002', null, 'El enlace anulado no sirve');
select throws_ok($$select public.vincular_alumno(repeat('0', 48))$$, 'P0002', null, 'Un token inventado no sirve');
select throws_ok($$select public.vincular_alumno('no-es-un-token')$$, 'P0002', null, 'Un texto cualquiera no sirve');
select is(public.vincular_alumno((select token from pruebas.tokens where nombre = 'caro')), 'Espacio de Ana',
  'Con su enlace se conecta y sabe a qué espacio');
select throws_ok($$select public.vincular_alumno((select token from pruebas.tokens where nombre = 'caro'))$$,
  'P0002', null, 'El enlace no sirve dos veces');
select throws_ok($$select public.vincular_alumno((select token from pruebas.tokens where nombre = 'dani'))$$,
  '23505', null, 'Una cuenta no puede ser dos alumnos del mismo espacio');

select is(jsonb_array_length(public.mi_plan_de_hoy()), 1, 'Ve un solo alumno: el suyo');
select is(public.mi_plan_de_hoy() -> 0 -> 'plan' ->> 'nombre', 'Fuerza Caro', 'Ve su plan activo');
select is(public.mi_plan_de_hoy() -> 0 -> 'plan' -> 'hoy' ->> 'nombre', 'Día A', 'Sin sesiones, le toca el primer día');
select is(public.mi_plan_de_hoy() #>> '{0,plan,hoy,bloques,0,ejercicios,0,video_url}', 'https://video.test/sentadilla',
  'Ve el ejercicio con su video');
select is_empty('select 1 from public.alumnos', 'No lee la tabla de alumnos');
select is_empty('select 1 from public.planes', 'No lee la tabla de planes');
select is_empty('select 1 from public.plan_dias', 'No lee los días del plan');
select throws_ok($$select public.crear_enlace_acceso_alumno('aaaaaaaa-0000-4000-8000-000000000002')$$,
  '42501', null, 'Un alumno no genera enlaces');

-- Dani se conecta con su propio enlace y solo ve lo suyo.
set local request.jwt.claims to '{"sub": "dddddddd-0000-4000-8000-0000000000ff", "role": "authenticated"}';
select lives_ok($$select public.vincular_alumno((select token from pruebas.tokens where nombre = 'dani'))$$,
  'Otra cuenta se conecta con su enlace');
select is(public.mi_plan_de_hoy() -> 0 -> 'plan' ->> 'nombre', 'Fuerza Dani', 'Y no ve el plan de Caro');

-- Ana: el alumno conectado ya no admite enlace nuevo; quitar la cuenta sí se puede.
set local request.jwt.claims to '{"sub": "aaaaaaaa-0000-4000-8000-0000000000ff", "role": "authenticated"}';
select throws_ok($$select public.crear_enlace_acceso_alumno('aaaaaaaa-0000-4000-8000-000000000001')$$,
  'P0002', null, 'Un alumno ya conectado no recibe otro enlace');
select lives_ok($$update public.alumnos set usuario_id = null where id = 'aaaaaaaa-0000-4000-8000-000000000002'$$,
  'El equipo puede desconectar la cuenta del alumno');

-- Con una sesión agendada hoy, le toca ese día.
reset role;
insert into public.sesiones (organizacion_id, alumno_id, plan_id, plan_dia_id, programada_para)
select organizacion_id, alumno_id, id, 'aaaaaaaa-0000-4000-8000-0000000000d2', now()
  from public.planes where id = 'aaaaaaaa-0000-4000-8000-0000000000a1';
set local role authenticated;
set local request.jwt.claims to '{"sub": "cccccccc-0000-4000-8000-0000000000ff", "role": "authenticated"}';
select is(public.mi_plan_de_hoy() -> 0 -> 'plan' -> 'hoy' ->> 'nombre', 'Día B', 'Con sesión agendada hoy, le toca ese día');

-- ============================================================
-- Sin sesión, nada de esto se puede llamar
-- ============================================================
reset role;
select ok(not has_function_privilege('anon', 'public.vincular_alumno(text)', 'execute')
          and not has_function_privilege('anon', 'public.mi_plan_de_hoy()', 'execute')
          and not has_function_privilege('anon', 'public.crear_enlace_acceso_alumno(uuid)', 'execute'),
  'El visitante sin sesión no ejecuta las funciones del alumno');

select * from finish();
rollback;
