-- ============================================================
-- Aislamiento entre organizaciones (RLS)
--   Dos entrenadores, cada uno en su espacio, con un alumno y todo lo que
--   cuelga de él. Ana (espacio A) no puede ver, crear, cambiar ni borrar nada
--   del espacio de Beto (B), ni por las tablas ni por las RPC.
--   Todo ocurre dentro de una transacción que se deshace al final.
--
-- Convención de ids de prueba: aaaaaaaa-… = espacio A, bbbbbbbb-… = espacio B;
-- el último bloque dice qué es (01 alumno, 02 condición, 03 nota, 04 medición,
-- 05 foto, 06 objetivo, 07 plantilla, 08 día de plantilla, 09 plan, 10 día del
-- plan, 11 bloque, 12 ejercicio del plan, 13 sesión, 14 ejercicio de sesión,
-- 15 serie, 16 cita, 17 solicitud, 18 junta, ff usuario).
-- ============================================================
begin;
create extension if not exists pgtap with schema extensions;
select plan(122);

-- ---------- Ayudas (se deshacen con la transacción) ----------
create schema pruebas;
grant usage on schema pruebas to anon, authenticated;

-- Id de un espacio por su slug (security definer: el usuario no tiene por qué verlo).
create function pruebas.org(p_slug text) returns uuid
language sql stable security definer set search_path = ''
as $$ select id from public.organizaciones where slug = p_slug $$;

-- Filas afectadas por una sentencia, ejecutada con el rol de quien llama.
create function pruebas.filas(p_sql text) returns integer
language plpgsql set search_path = ''
as $$ declare n integer; begin execute p_sql; get diagnostics n = row_count; return n; end $$;

-- Filas visibles de una tabla con ese id, con el rol de quien llama.
create function pruebas.visibles(p_tabla text, p_id uuid) returns integer
language plpgsql set search_path = ''
as $$ declare n integer; begin execute format('select count(*) from public.%I where id = $1', p_tabla) into n using p_id; return n; end $$;

grant execute on all functions in schema pruebas to anon, authenticated;

-- Las tablas con datos de un alumno y la columna que se intenta cambiar.
create table pruebas.tablas (tabla text primary key, sufijo text not null, columna text not null);
grant select on pruebas.tablas to anon, authenticated;
insert into pruebas.tablas values
  ('alumnos',            '01', 'nombres'),
  ('condiciones_alumno', '02', 'descripcion'),
  ('notas_alumno',       '03', 'contenido'),
  ('mediciones',         '04', 'notas'),
  ('fotos_progreso',     '05', 'notas'),
  ('objetivos_alumno',   '06', 'nombre'),
  ('plantillas',         '07', 'nombre'),
  ('plantilla_dias',     '08', 'nombre'),
  ('planes',             '09', 'nombre'),
  ('plan_dias',          '10', 'nombre'),
  ('plan_bloques',       '11', 'nombre'),
  ('plan_ejercicios',    '12', 'notas'),
  ('sesiones',           '13', 'notas'),
  ('sesion_ejercicios',  '14', 'notas'),
  ('sesion_series',      '15', 'notas'),
  ('citas',              '16', 'notas'),
  ('solicitudes',        '17', 'estado'),
  ('juntas',             '18', 'pedido');

create function pruebas.id(p_espacio text, p_sufijo text) returns uuid
language sql immutable set search_path = ''
as $$ select (repeat(p_espacio, 8) || '-0000-4000-8000-0000000000' || p_sufijo)::uuid $$;
grant execute on function pruebas.id(text, text) to anon, authenticated;

-- ---------- Datos (como postgres: sin RLS) ----------
-- El trigger de registro crea el perfil y un espacio personal con el usuario como propietario.
insert into auth.users (id, email, raw_user_meta_data) values
  (pruebas.id('a', 'ff'), 'ana@prueba.test',  '{"nombres": "Ana", "apellidos": "Uno"}'),
  (pruebas.id('b', 'ff'), 'beto@prueba.test', '{"nombres": "Beto", "apellidos": "Dos"}');

update public.organizaciones o set slug = 'prueba-' || left(m.usuario_id::text, 1)
from public.miembros_organizacion m
where m.organizacion_id = o.id and m.usuario_id in (pruebas.id('a', 'ff'), pruebas.id('b', 'ff'));

do $$
declare
  e text;
  v_org uuid;
  v_usuario uuid;
  v_ejercicio uuid := (select id from public.ejercicios where es_global order by nombre limit 1);
begin
  foreach e in array array['a', 'b'] loop
    v_org := pruebas.org('prueba-' || e);
    v_usuario := pruebas.id(e, 'ff');
    insert into public.alumnos (id, organizacion_id, nombres, apellidos)
      values (pruebas.id(e, '01'), v_org, 'Alumno', upper(e));
    insert into public.condiciones_alumno (id, alumno_id, tipo, descripcion)
      values (pruebas.id(e, '02'), pruebas.id(e, '01'), 'lesion', 'Rodilla');
    insert into public.notas_alumno (id, alumno_id, autor_id, contenido)
      values (pruebas.id(e, '03'), pruebas.id(e, '01'), v_usuario, 'Nota privada');
    insert into public.mediciones (id, alumno_id, peso_kg)
      values (pruebas.id(e, '04'), pruebas.id(e, '01'), 70);
    insert into public.fotos_progreso (id, alumno_id, ruta_storage, categoria)
      values (pruebas.id(e, '05'), pruebas.id(e, '01'), v_org || '/' || pruebas.id(e, '01') || '/frente.jpg', 'frente');
    insert into public.objetivos_alumno (id, alumno_id, tipo, nombre)
      values (pruebas.id(e, '06'), pruebas.id(e, '01'), 'fuerza', 'Fuerza');
    insert into public.plantillas (id, organizacion_id, creado_por, nombre)
      values (pruebas.id(e, '07'), v_org, v_usuario, 'Plantilla');
    insert into public.plantilla_dias (id, plantilla_id, nombre, orden)
      values (pruebas.id(e, '08'), pruebas.id(e, '07'), 'Día 1', 1);
    insert into public.planes (id, organizacion_id, alumno_id, creado_por, nombre, estado)
      values (pruebas.id(e, '09'), v_org, pruebas.id(e, '01'), v_usuario, 'Plan', 'activo');
    insert into public.plan_dias (id, plan_id, nombre, orden)
      values (pruebas.id(e, '10'), pruebas.id(e, '09'), 'Día 1', 1);
    insert into public.plan_bloques (id, plan_dia_id, nombre, tipo)
      values (pruebas.id(e, '11'), pruebas.id(e, '10'), 'A', 'fuerza');
    insert into public.plan_ejercicios (id, plan_bloque_id, ejercicio_id, series, repeticiones)
      values (pruebas.id(e, '12'), pruebas.id(e, '11'), v_ejercicio, 3, '8-10');
    insert into public.sesiones (id, organizacion_id, alumno_id, plan_id, plan_dia_id, estado, iniciada_en, completada_en)
      values (pruebas.id(e, '13'), v_org, pruebas.id(e, '01'), pruebas.id(e, '09'), pruebas.id(e, '10'),
              'completada', now() - interval '1 hour', now());
    insert into public.sesion_ejercicios (id, sesion_id, plan_ejercicio_id, ejercicio_id)
      values (pruebas.id(e, '14'), pruebas.id(e, '13'), pruebas.id(e, '12'), v_ejercicio);
    insert into public.sesion_series (id, sesion_ejercicio_id, numero_serie, peso, repeticiones, completada)
      values (pruebas.id(e, '15'), pruebas.id(e, '14'), 1, 60, 8, true);
    insert into public.citas (id, organizacion_id, entrenador_id, alumno_id, inicia_en, termina_en)
      values (pruebas.id(e, '16'), v_org, v_usuario, pruebas.id(e, '01'),
              date_trunc('hour', now()) + interval '1 day', date_trunc('hour', now()) + interval '25 hours');
    insert into public.solicitudes (id, organizacion_id, tipo, nombres, correo)
      values (pruebas.id(e, '17'), v_org, 'registro', 'Interesado', e || '@interesado.test');
    insert into public.juntas (id, organizacion_id, alumno_id, autor_id, pedido, resultado)
      values (pruebas.id(e, '18'), v_org, pruebas.id(e, '01'), v_usuario, 'Revisar', '{}');
    insert into storage.objects (bucket_id, name)
      values ('fotos-progreso', v_org || '/' || pruebas.id(e, '01') || '/frente.jpg');
  end loop;
end $$;

-- ============================================================
-- Como Ana (espacio A)
-- ============================================================
set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-0000-4000-8000-0000000000ff", "role": "authenticated"}';

-- Control positivo: ve lo suyo (si esto fallara, los "no ve" de abajo no probarían nada).
select is(pruebas.visibles(t.tabla, pruebas.id('a', t.sufijo)), 1, 'Ana ve su fila de ' || t.tabla)
from pruebas.tablas t order by t.sufijo;

-- No ve nada de B.
select is(pruebas.visibles(t.tabla, pruebas.id('b', t.sufijo)), 0, 'Ana NO ve la fila de B en ' || t.tabla)
from pruebas.tablas t order by t.sufijo;

-- No cambia nada de B (RLS filtra la fila: 0 afectadas).
select is(
  pruebas.filas(format('update public.%I set %I = %I where id = %L', t.tabla, t.columna, t.columna, pruebas.id('b', t.sufijo))),
  0, 'Ana NO puede editar la fila de B en ' || t.tabla)
from pruebas.tablas t order by t.sufijo;

-- No borra nada de B. (Hijas antes que padres para que una cascada no tape nada.)
select is(
  pruebas.filas(format('delete from public.%I where id = %L', t.tabla, pruebas.id('b', t.sufijo))),
  0, 'Ana NO puede borrar la fila de B en ' || t.tabla)
from pruebas.tablas t order by t.sufijo desc;

-- ---------- Crear cosas en el espacio de B ----------
select throws_ok(
  format($$insert into public.alumnos (organizacion_id, nombres, apellidos) values (%L, 'Intruso', 'X')$$, pruebas.org('prueba-b')),
  '42501', null, 'Ana NO puede crear alumnos en el espacio de B');
select throws_ok(
  format($$insert into public.notas_alumno (alumno_id, autor_id, contenido) values (%L, %L, 'x')$$, pruebas.id('b', '01'), pruebas.id('a', 'ff')),
  '42501', null, 'Ana NO puede escribir notas a un alumno de B');
select throws_ok(
  format($$insert into public.mediciones (alumno_id, peso_kg) values (%L, 80)$$, pruebas.id('b', '01')),
  '42501', null, 'Ana NO puede registrar mediciones a un alumno de B');
select throws_ok(
  format($$insert into public.condiciones_alumno (alumno_id, tipo, descripcion) values (%L, 'dolor', 'x')$$, pruebas.id('b', '01')),
  '42501', null, 'Ana NO puede crear condiciones a un alumno de B');
select throws_ok(
  format($$insert into public.fotos_progreso (alumno_id, ruta_storage, categoria) values (%L, 'x/y/z.jpg', 'frente')$$, pruebas.id('b', '01')),
  '42501', null, 'Ana NO puede registrar fotos a un alumno de B');
select throws_ok(
  format($$insert into public.objetivos_alumno (alumno_id, tipo, nombre) values (%L, 'fuerza', 'x')$$, pruebas.id('b', '01')),
  '42501', null, 'Ana NO puede crear objetivos a un alumno de B');
select throws_ok(
  format($$insert into public.citas (organizacion_id, entrenador_id, alumno_id, inicia_en, termina_en)
           values (%L, %L, %L, now() + interval '3 days', now() + interval '3 days 1 hour')$$,
         pruebas.org('prueba-b'), pruebas.id('b', 'ff'), pruebas.id('b', '01')),
  '42501', null, 'Ana NO puede agendar citas en el espacio de B');
select throws_ok(
  format($$insert into public.sesiones (organizacion_id, alumno_id) values (%L, %L)$$, pruebas.org('prueba-b'), pruebas.id('b', '01')),
  '42501', null, 'Ana NO puede crear sesiones en el espacio de B');
select throws_ok(
  format($$insert into public.planes (organizacion_id, alumno_id, creado_por, nombre) values (%L, %L, %L, 'x')$$,
         pruebas.org('prueba-b'), pruebas.id('b', '01'), pruebas.id('a', 'ff')),
  '42501', null, 'Ana NO puede crear planes en el espacio de B');
select throws_ok(
  format($$insert into public.plan_dias (plan_id, nombre, orden) values (%L, 'Intruso', 9)$$, pruebas.id('b', '09')),
  '42501', null, 'Ana NO puede añadir días al plan de B');
select throws_ok(
  format($$insert into public.sesion_series (sesion_ejercicio_id, numero_serie, peso, repeticiones) values (%L, 9, 100, 1)$$, pruebas.id('b', '14')),
  '42501', null, 'Ana NO puede apuntar series en una sesión de B');
select throws_ok(
  format($$insert into public.juntas (organizacion_id, pedido, resultado) values (%L, 'x', '{}')$$, pruebas.org('prueba-b')),
  '42501', null, 'Ana NO puede guardar juntas en el espacio de B');
select throws_ok(
  format($$insert into public.solicitudes (organizacion_id, tipo, nombres, correo) values (%L, 'contacto', 'x', 'x@x.test')$$, pruebas.org('prueba-a')),
  '42501', null, 'Nadie inserta solicitudes directo (ni en su propio espacio)');
select throws_ok(
  format($$insert into public.miembros_organizacion (organizacion_id, usuario_id, rol) values (%L, %L, 'admin')$$, pruebas.org('prueba-b'), pruebas.id('a', 'ff')),
  '42501', null, 'Ana NO puede meterse como miembro del espacio de B');
select throws_ok(
  format($$insert into storage.objects (bucket_id, name) values ('fotos-progreso', %L)$$, pruebas.org('prueba-b') || '/' || pruebas.id('b', '01') || '/intruso.jpg'),
  '42501', null, 'Ana NO puede subir archivos a la carpeta de B en storage');

-- ---------- Mover lo propio hacia B ----------
select throws_ok(
  format($$update public.notas_alumno set alumno_id = %L where id = %L$$, pruebas.id('b', '01'), pruebas.id('a', '03')),
  '42501', null, 'Ana NO puede mover su nota a un alumno de B');
select throws_ok(
  format($$update public.alumnos set organizacion_id = %L where id = %L$$, pruebas.org('prueba-b'), pruebas.id('a', '01')),
  '42501', null, 'Ana NO puede mover su alumno al espacio de B');
select throws_ok(
  format($$insert into public.citas (organizacion_id, entrenador_id, alumno_id, inicia_en, termina_en)
           values (%L, %L, %L, now() + interval '4 days', now() + interval '4 days 1 hour')$$,
         pruebas.org('prueba-a'), pruebas.id('a', 'ff'), pruebas.id('b', '01')),
  '23503', null, 'Una cita de A no puede apuntar a un alumno de B (FK compuesta)');

-- ---------- Organización, perfiles, miembros, auditoría, storage ----------
select is(pruebas.visibles('organizaciones', pruebas.org('prueba-b')), 0, 'Ana NO ve el espacio de B');
select is(pruebas.filas(format($$update public.organizaciones set nombre = 'Hackeado' where id = %L$$, pruebas.org('prueba-b'))), 0,
  'Ana NO puede editar el espacio de B');
select is(pruebas.visibles('perfiles', pruebas.id('b', 'ff')), 0, 'Ana NO ve el perfil de Beto');
select is_empty(format($$select 1 from public.miembros_organizacion where organizacion_id = %L$$, pruebas.org('prueba-b')),
  'Ana NO ve los miembros del espacio de B');
select isnt_empty(format($$select 1 from public.registros_auditoria where organizacion_id = %L$$, pruebas.org('prueba-a')),
  'Ana (propietaria) ve la auditoría de su espacio');
select is_empty(format($$select 1 from public.registros_auditoria where organizacion_id = %L$$, pruebas.org('prueba-b')),
  'Ana NO ve la auditoría del espacio de B');
select isnt_empty(format($$select 1 from storage.objects where name like %L$$, pruebas.org('prueba-a') || '/%'),
  'Ana ve las fotos de su espacio en storage');
select is_empty(format($$select 1 from storage.objects where name like %L$$, pruebas.org('prueba-b') || '/%'),
  'Ana NO ve las fotos de B en storage');

-- ---------- RPC ----------
select isnt_empty(format($$select * from public.historial_progreso_alumno(%L)$$, pruebas.id('a', '01')),
  'historial_progreso_alumno devuelve el historial del alumno propio');
select is_empty(format($$select * from public.historial_progreso_alumno(%L)$$, pruebas.id('b', '01')),
  'historial_progreso_alumno NO devuelve nada de un alumno de B');
select throws_ok(format($$select public.aceptar_solicitud(%L)$$, pruebas.id('b', '17')),
  'P0002', null, 'aceptar_solicitud NO acepta solicitudes de B');
select throws_ok(format($$select public.asignar_plantilla(%L, %L)$$, pruebas.id('b', '07'), pruebas.id('a', '01')),
  'P0002', null, 'asignar_plantilla NO copia una plantilla de B');
select throws_ok(format($$select public.asignar_plantilla(%L, %L)$$, pruebas.id('a', '07'), pruebas.id('b', '01')),
  '23503', null, 'asignar_plantilla NO asigna a un alumno de B');
select throws_ok(format($$select public.iniciar_sesion_desde_plan(%L)$$, pruebas.id('b', '10')),
  'P0002', null, 'iniciar_sesion_desde_plan NO usa un día de un plan de B');
select throws_ok(format($$select public.activar_plan(%L)$$, pruebas.id('b', '09')),
  'P0002', null, 'activar_plan NO toca planes de B');
select throws_ok(format($$select public.guardar_plan(%L, 'x', null, null, '[{"nombre": "x", "bloques": []}]')$$, pruebas.id('b', '09')),
  'P0002', null, 'guardar_plan NO reescribe planes de B');
select lives_ok(format($$select public.rellenar_sesion_desde_dia(%L, %L)$$, pruebas.id('a', '13'), pruebas.id('b', '10')),
  'rellenar_sesion_desde_dia con un día de B no falla…');
select is((select count(*)::int from public.sesion_ejercicios where sesion_id = pruebas.id('a', '13')), 1,
  '…pero NO copia a la sesión de A la prescripción del plan de B');
select throws_ok(
  format($$select public.reemplazar_relaciones_ejercicio(%L, '[{"id": "%s", "rol": "principal"}]', '{}')$$,
         (select id from public.ejercicios where es_global order by nombre limit 1),
         (select id from public.musculos order by slug limit 1)),
  '42501', null, 'reemplazar_relaciones_ejercicio NO modifica un ejercicio global');

-- ============================================================
-- Como Beto (espacio B): tampoco ve lo de A
-- ============================================================
set local request.jwt.claims to '{"sub": "bbbbbbbb-0000-4000-8000-0000000000ff", "role": "authenticated"}';

select is(pruebas.visibles(t.tabla, pruebas.id('a', t.sufijo)), 0, 'Beto NO ve la fila de A en ' || t.tabla)
from pruebas.tablas t where t.sufijo in ('01', '02', '03', '04', '13', '16', '17', '18') order by t.sufijo;
select is_empty(format($$select * from public.historial_progreso_alumno(%L)$$, pruebas.id('a', '01')),
  'historial_progreso_alumno NO devuelve nada de un alumno de A a Beto');

-- ============================================================
-- De vuelta como postgres: lo de B sigue intacto
-- ============================================================
reset role;
reset request.jwt.claims;

select is(
  (select count(*)::int from pruebas.tablas t where pruebas.visibles(t.tabla, pruebas.id('b', t.sufijo)) = 1),
  18, 'Todas las filas de B siguen existiendo');
select is((select nombres from public.alumnos where id = pruebas.id('b', '01')), 'Alumno', 'El alumno de B no cambió');
select is((select nombre from public.organizaciones where id = pruebas.org('prueba-b')), 'Espacio de Beto', 'El espacio de B no cambió');
select is((select count(*)::int from public.miembros_organizacion where organizacion_id = pruebas.org('prueba-b')), 1,
  'El espacio de B sigue teniendo un solo miembro');

select * from finish();
rollback;
