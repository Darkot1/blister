-- ============================================================
-- El equipo no se conecta como alumno
--   * Si el entrenador (o alguien de su equipo) abre el enlace con su sesión, no se conecta.
--   * El enlace sigue sirviendo para el alumno.
--   * Un entrenador de otro espacio sí puede ser alumno de este.
-- ============================================================
begin;
create extension if not exists pgtap with schema extensions;
select plan(8);

create schema pruebas;
grant usage on schema pruebas to anon, authenticated;
create table pruebas.tokens (nombre text primary key, token text);
grant all on pruebas.tokens to anon, authenticated;

insert into auth.users (id, email, raw_user_meta_data) values
  ('aaaaaaaa-0000-4000-8000-0000000000ff', 'ana@prueba.test',  '{"nombres": "Ana", "apellidos": "Uno"}'),
  ('bbbbbbbb-0000-4000-8000-0000000000ff', 'beto@prueba.test', '{"nombres": "Beto", "apellidos": "Dos"}'),
  ('eeeeeeee-0000-4000-8000-0000000000ff', 'eva@prueba.test',  '{"nombres": "Eva", "apellidos": "Tres"}');

-- Eva entrena en el espacio de Ana; Caro y Dani son alumnos de Ana.
insert into public.miembros_organizacion (organizacion_id, usuario_id, rol)
select organizacion_id, 'eeeeeeee-0000-4000-8000-0000000000ff', 'entrenador'
  from public.miembros_organizacion where usuario_id = 'aaaaaaaa-0000-4000-8000-0000000000ff';
insert into public.alumnos (id, organizacion_id, nombres, apellidos)
select v.id, m.organizacion_id, v.nombres, 'Prueba'
  from public.miembros_organizacion m,
       (values ('aaaaaaaa-0000-4000-8000-000000000001'::uuid, 'Caro'),
               ('aaaaaaaa-0000-4000-8000-000000000002'::uuid, 'Dani')) v(id, nombres)
 where m.usuario_id = 'aaaaaaaa-0000-4000-8000-0000000000ff';

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-0000-4000-8000-0000000000ff", "role": "authenticated"}';
insert into pruebas.tokens values
  ('caro', public.crear_enlace_acceso_alumno('aaaaaaaa-0000-4000-8000-000000000001')),
  ('dani', public.crear_enlace_acceso_alumno('aaaaaaaa-0000-4000-8000-000000000002'));

-- Ana abre el enlace de Caro con su propia sesión.
select throws_ok($$select public.vincular_alumno((select token from pruebas.tokens where nombre = 'caro'))$$,
  'P0001', 'Este enlace es para tu alumno y lo abriste con tu cuenta de entrenador. Mándaselo para que lo abra en su celular.',
  'La entrenadora no se conecta como su propia alumna');

-- Eva, del mismo equipo, tampoco.
set local request.jwt.claims to '{"sub": "eeeeeeee-0000-4000-8000-0000000000ff", "role": "authenticated"}';
select throws_ok($$select public.vincular_alumno((select token from pruebas.tokens where nombre = 'caro'))$$,
  'P0001', null, 'Alguien del equipo tampoco');

reset role;
select is((select usuario_id from public.alumnos where id = 'aaaaaaaa-0000-4000-8000-000000000001'), null,
  'Caro sigue sin cuenta conectada');
select is((select estado from public.accesos_alumno where alumno_id = 'aaaaaaaa-0000-4000-8000-000000000001'), 'pendiente',
  'El enlace de Caro sigue sin usar');

-- Beto entrena en otro espacio y sí puede ser alumno de Ana.
set local role authenticated;
set local request.jwt.claims to '{"sub": "bbbbbbbb-0000-4000-8000-0000000000ff", "role": "authenticated"}';
select lives_ok($$select public.vincular_alumno((select token from pruebas.tokens where nombre = 'dani'))$$,
  'Un entrenador de otro espacio se conecta como alumno');

reset role;
select is((select usuario_id from public.alumnos where id = 'aaaaaaaa-0000-4000-8000-000000000002'),
  'bbbbbbbb-0000-4000-8000-0000000000ff'::uuid, 'Dani queda conectado a la cuenta de Beto');

-- El enlace de Caro todavía le sirve a quien no es del equipo: una cuenta nueva.
insert into auth.users (id, email, raw_user_meta_data) values
  ('cccccccc-0000-4000-8000-0000000000ff', 'caro@prueba.test', '{"nombres": "Caro", "rol": "alumno"}');
set local role authenticated;
set local request.jwt.claims to '{"sub": "cccccccc-0000-4000-8000-0000000000ff", "role": "authenticated"}';
select lives_ok($$select public.vincular_alumno((select token from pruebas.tokens where nombre = 'caro'))$$,
  'Caro se conecta con el mismo enlace');
select is(public.mi_plan_de_hoy() -> 0 ->> 'nombres', 'Caro', 'Y ve lo suyo');

select * from finish();
rollback;
