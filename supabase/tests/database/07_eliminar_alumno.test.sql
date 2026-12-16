-- ============================================================
-- Eliminar alumnos (public.eliminar_alumno)
--   * Solo propietario o admin del espacio; otro espacio ni lo ve.
--   * Solo alumnos archivados y sin sesiones ni citas.
--   * Si no se puede, no se borra nada (ni sus planes).
--   * Comprobar no borra; eliminar se lleva planes, días y filas de fotos.
-- ============================================================
begin;
create extension if not exists pgtap with schema extensions;
select plan(16);

insert into auth.users (id, email, raw_user_meta_data) values
  ('aaaaaaaa-0000-4000-8000-0000000000ff', 'ana@prueba.test',  '{"nombres": "Ana", "apellidos": "Uno"}'),
  ('bbbbbbbb-0000-4000-8000-0000000000ff', 'beto@prueba.test', '{"nombres": "Beto", "apellidos": "Dos"}'),
  ('eeeeeeee-0000-4000-8000-0000000000ff', 'ema@prueba.test',  '{"nombres": "Ema", "apellidos": "Tres"}');

-- Ema entra al espacio de Ana como entrenadora.
insert into public.miembros_organizacion (organizacion_id, usuario_id, rol)
select organizacion_id, 'eeeeeeee-0000-4000-8000-0000000000ff', 'entrenador'
  from public.miembros_organizacion where usuario_id = 'aaaaaaaa-0000-4000-8000-0000000000ff';

insert into public.alumnos (id, organizacion_id, nombres, apellidos, estado)
select v.id, m.organizacion_id, v.nombres, 'Prueba', v.estado
  from public.miembros_organizacion m,
       (values ('aaaaaaaa-0000-4000-8000-000000000001'::uuid, 'Pedro', 'archivado'),
               ('aaaaaaaa-0000-4000-8000-000000000002'::uuid, 'Lucía', 'archivado'),
               ('aaaaaaaa-0000-4000-8000-000000000003'::uuid, 'Sofi',  'archivado'),
               ('aaaaaaaa-0000-4000-8000-000000000004'::uuid, 'Mario', 'activo')) v(id, nombres, estado)
 where m.usuario_id = 'aaaaaaaa-0000-4000-8000-0000000000ff' and m.rol = 'propietario';

insert into public.planes (id, organizacion_id, alumno_id, creado_por, nombre, estado)
select v.plan, a.organizacion_id, a.id, 'aaaaaaaa-0000-4000-8000-0000000000ff', 'Plan', 'archivado'
  from public.alumnos a
  join (values ('aaaaaaaa-0000-4000-8000-000000000001'::uuid, 'aaaaaaaa-0000-4000-8000-0000000000a1'::uuid),
               ('aaaaaaaa-0000-4000-8000-000000000002'::uuid, 'aaaaaaaa-0000-4000-8000-0000000000a2'::uuid)) v(alumno, plan)
    on v.alumno = a.id;
insert into public.plan_dias (id, plan_id, nombre, orden) values
  ('aaaaaaaa-0000-4000-8000-0000000000d1', 'aaaaaaaa-0000-4000-8000-0000000000a1', 'Día A', 1);
insert into public.fotos_progreso (alumno_id, ruta_storage, categoria)
select 'aaaaaaaa-0000-4000-8000-000000000001', a.organizacion_id || '/aaaaaaaa-0000-4000-8000-000000000001/foto.jpg', 'frente'
  from public.alumnos a where a.id = 'aaaaaaaa-0000-4000-8000-000000000001';
insert into public.citas (organizacion_id, entrenador_id, alumno_id, inicia_en, termina_en)
select organizacion_id, 'aaaaaaaa-0000-4000-8000-0000000000ff', id, now() - interval '2 days', now() - interval '2 days' + interval '1 hour'
  from public.alumnos where id = 'aaaaaaaa-0000-4000-8000-000000000002';
insert into public.sesiones (organizacion_id, alumno_id, estado)
select organizacion_id, id, 'completada' from public.alumnos where id = 'aaaaaaaa-0000-4000-8000-000000000003';

-- ============================================================
-- Quién puede
-- ============================================================
set local role anon;
select throws_ok($$select public.eliminar_alumno('aaaaaaaa-0000-4000-8000-000000000001')$$,
  '42501', null, 'Sin sesión no se puede llamar');

set local role authenticated;
set local request.jwt.claims to '{"sub": "bbbbbbbb-0000-4000-8000-0000000000ff", "role": "authenticated"}';
select throws_ok($$select public.eliminar_alumno('aaaaaaaa-0000-4000-8000-000000000001')$$,
  'P0002', 'No se encontró el alumno.', 'Otro espacio ni siquiera ve al alumno');

set local request.jwt.claims to '{"sub": "eeeeeeee-0000-4000-8000-0000000000ff", "role": "authenticated"}';
select throws_ok($$select public.eliminar_alumno('aaaaaaaa-0000-4000-8000-000000000001')$$,
  '42501', 'Solo el propietario o un administrador puede eliminar alumnos.', 'Una entrenadora del espacio no puede eliminar');

-- ============================================================
-- Qué alumnos se pueden eliminar
-- ============================================================
set local request.jwt.claims to '{"sub": "aaaaaaaa-0000-4000-8000-0000000000ff", "role": "authenticated"}';
select throws_ok($$select public.eliminar_alumno('aaaaaaaa-0000-4000-8000-000000000004')$$,
  'P0001', 'Archívalo primero: solo se eliminan alumnos archivados.', 'Un alumno activo no se elimina');
select throws_ok($$select public.eliminar_alumno('aaaaaaaa-0000-4000-8000-000000000002')$$,
  'P0001', 'No se puede eliminar a Lucía: tiene 1 cita. Déjalo archivado para conservar ese historial.',
  'Con citas no se elimina');
select throws_ok($$select public.eliminar_alumno('aaaaaaaa-0000-4000-8000-000000000003')$$,
  'P0001', 'No se puede eliminar a Sofi: tiene 1 sesión registrada. Déjalo archivado para conservar ese historial.',
  'Con sesiones no se elimina');
select ok(exists (select 1 from public.planes where id = 'aaaaaaaa-0000-4000-8000-0000000000a2'),
  'Si no se puede eliminar, su plan sigue ahí');
select throws_ok($$select public.eliminar_alumno('aaaaaaaa-0000-4000-8000-000000000099')$$,
  'P0002', 'No se encontró el alumno.', 'Un alumno que no existe');

-- ============================================================
-- Comprobar no borra
-- ============================================================
select is(
  public.eliminar_alumno('aaaaaaaa-0000-4000-8000-000000000001', true) -> 'rutas',
  (select to_jsonb(array[organizacion_id || '/aaaaaaaa-0000-4000-8000-000000000001/foto.jpg'])
     from public.alumnos where id = 'aaaaaaaa-0000-4000-8000-000000000001'),
  'Comprobar devuelve las rutas de sus fotos');
select ok(exists (select 1 from public.alumnos where id = 'aaaaaaaa-0000-4000-8000-000000000001'),
  'Comprobar no borra al alumno');
select ok(exists (select 1 from public.planes where id = 'aaaaaaaa-0000-4000-8000-0000000000a1'),
  'Comprobar no borra su plan');

-- ============================================================
-- Eliminar
-- ============================================================
select is(
  (public.eliminar_alumno('aaaaaaaa-0000-4000-8000-000000000001') ->> 'organizacion_id')::uuid,
  (select organizacion_id from public.miembros_organizacion
    where usuario_id = 'aaaaaaaa-0000-4000-8000-0000000000ff' and rol = 'propietario'),
  'Eliminar devuelve el espacio del alumno');
select ok(not exists (select 1 from public.alumnos where id = 'aaaaaaaa-0000-4000-8000-000000000001'),
  'El alumno ya no está');
select ok(not exists (select 1 from public.planes where id = 'aaaaaaaa-0000-4000-8000-0000000000a1'),
  'Su plan se fue con él');

reset role;
select ok(not exists (select 1 from public.plan_dias where id = 'aaaaaaaa-0000-4000-8000-0000000000d1'),
  'Los días de su plan también');
select ok(not exists (select 1 from public.fotos_progreso where alumno_id = 'aaaaaaaa-0000-4000-8000-000000000001'),
  'Las filas de sus fotos también');

select * from finish();
rollback;
