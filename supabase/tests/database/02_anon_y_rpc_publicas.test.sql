-- ============================================================
-- Visitante sin sesión (rol anon) y RPC públicas
--   * anon no lee ninguna tabla ni vista de public ni los archivos privados.
--   * pagina_publica solo expone espacios activos con la página encendida, y
--     solo los campos públicos.
--   * enviar_solicitud_web exige el secreto del servidor (Vault) y valida.
--   * Las RPC del webhook de Telegram no hacen nada sin su secreto.
-- ============================================================
begin;
create extension if not exists pgtap with schema extensions;
select plan(33);

-- ---------- Ayudas ----------
create schema pruebas;
grant usage on schema pruebas to anon, authenticated;

create function pruebas.org(p_slug text) returns uuid
language sql stable security definer set search_path = ''
as $$ select id from public.organizaciones where slug = p_slug $$;

-- Tablas y vistas de public de las que quien llama puede leer alguna fila.
create function pruebas.tablas_legibles() returns table (tabla text, filas bigint)
language plpgsql set search_path = ''
as $$
declare t record; n bigint;
begin
  for t in
    select c.relname from pg_class c join pg_namespace s on s.oid = c.relnamespace
    where s.nspname = 'public' and c.relkind in ('r', 'p', 'v', 'm') order by 1
  loop
    begin
      execute format('select count(*) from public.%I', t.relname) into n;
    exception when insufficient_privilege then n := 0;
    end;
    if n > 0 then tabla := t.relname; filas := n; return next; end if;
  end loop;
end
$$;

grant execute on all functions in schema pruebas to anon, authenticated;

-- ---------- Datos ----------
insert into auth.users (id, email, raw_user_meta_data) values
  ('aaaaaaaa-0000-4000-8000-0000000000ff', 'ana@prueba.test',   '{"nombres": "Ana", "apellidos": "Uno"}'),
  ('bbbbbbbb-0000-4000-8000-0000000000ff', 'beto@prueba.test',  '{"nombres": "Beto", "apellidos": "Dos"}'),
  ('cccccccc-0000-4000-8000-0000000000ff', 'caro@prueba.test',  '{"nombres": "Caro", "apellidos": "Tres"}');
update public.perfiles set telefono = '3001234567' where id = 'bbbbbbbb-0000-4000-8000-0000000000ff';

-- A: página apagada. B: página encendida. C: página encendida pero espacio suspendido.
update public.organizaciones o
   set slug = 'prueba-' || left(m.usuario_id::text, 1),
       pagina_publica = left(m.usuario_id::text, 1) in ('b', 'c'),
       estado = case when left(m.usuario_id::text, 1) = 'c' then 'suspendido' else 'activo' end,
       titular = 'Entrena conmigo'
from public.miembros_organizacion m
where m.organizacion_id = o.id and left(m.usuario_id::text, 8) in ('aaaaaaaa', 'bbbbbbbb', 'cccccccc');

insert into public.alumnos (id, organizacion_id, nombres, apellidos, correo) values
  ('bbbbbbbb-0000-4000-8000-000000000001', pruebas.org('prueba-b'), 'Alumno', 'B', 'alumno@b.test');
insert into public.mediciones (alumno_id, peso_kg) values ('bbbbbbbb-0000-4000-8000-000000000001', 70);
insert into public.notas_alumno (alumno_id, autor_id, contenido)
  values ('bbbbbbbb-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-0000000000ff', 'Privada');
insert into public.solicitudes (organizacion_id, tipo, nombres, correo)
  values (pruebas.org('prueba-b'), 'registro', 'Previa', 'previa@b.test');
insert into storage.objects (bucket_id, name)
  values ('fotos-progreso', pruebas.org('prueba-b') || '/bbbbbbbb-0000-4000-8000-000000000001/frente.jpg');

-- ============================================================
-- Como visitante sin sesión
-- ============================================================
set local role anon;
set local request.jwt.claims to '{"role": "anon"}';

select is_empty('select * from pruebas.tablas_legibles()', 'anon no lee ninguna fila de ninguna tabla ni vista de public');
select is_empty($$select 1 from storage.objects where bucket_id in ('fotos-progreso', 'adjuntos', 'medios-ejercicios')$$,
  'anon no ve archivos privados en storage');
select throws_ok($$insert into public.alumnos (organizacion_id, nombres, apellidos) values (gen_random_uuid(), 'x', 'y')$$,
  '42501', null, 'anon no puede crear alumnos');
select throws_ok(format($$insert into storage.objects (bucket_id, name) values ('fotos-progreso', %L)$$,
                        pruebas.org('prueba-b') || '/x/intruso.jpg'),
  '42501', null, 'anon no puede subir fotos de progreso sin una subida de Telegram válida');
select throws_ok($$select * from public.historial_progreso_alumno('bbbbbbbb-0000-4000-8000-000000000001')$$,
  '42501', null, 'anon no puede llamar historial_progreso_alumno');
select throws_ok($$select public.aceptar_solicitud(gen_random_uuid())$$, '42501', null, 'anon no puede llamar aceptar_solicitud');
select throws_ok($$select public.crear_organizacion('x', 'xyz')$$, '42501', null, 'anon no puede llamar crear_organizacion');
select throws_ok(
  $$select public.registrar_solicitud(null, 'prueba-b', 'contacto', 'X', '', 'x@x.test', '', null, 'hola', true, null, null)$$,
  '42501', null, 'anon no puede llamar registrar_solicitud (salta el secreto)');
select hasnt_function('public', 'enviar_solicitud', 'Las entradas viejas sin secreto (enviar_solicitud) ya no existen');

-- ---------- pagina_publica ----------
select isnt(public.pagina_publica('prueba-b'), null, 'pagina_publica devuelve la página encendida');
select is(public.pagina_publica('PRUEBA-B') ->> 'titular', 'Entrena conmigo', 'pagina_publica ignora mayúsculas en el slug');
select is(public.pagina_publica('prueba-a'), null, 'pagina_publica NO devuelve una página apagada');
select is(public.pagina_publica('prueba-c'), null, 'pagina_publica NO devuelve la página de un espacio suspendido');
select is(public.pagina_publica('no-existe'), null, 'pagina_publica devuelve null si el slug no existe');
select is(
  (select array_agg(k order by k) from jsonb_object_keys(public.pagina_publica('prueba-b')) k),
  array['certificaciones', 'diseno', 'entrenadores', 'experiencia_anos', 'foto_ruta', 'instagram', 'metodos',
        'modalidad', 'nombre', 'oferta_inicial', 'presentacion', 'respuesta_horas', 'testimonios', 'titular',
        'ubicacion', 'whatsapp'],
  'pagina_publica solo expone los campos públicos (sin id, slug interno, estado…)');
select is(
  (select array_agg(distinct k order by k)
     from jsonb_array_elements(public.pagina_publica('prueba-b') -> 'entrenadores') e, jsonb_object_keys(e) k),
  array['apellidos', 'avatar_url', 'nombres'],
  'Los entrenadores de la página solo muestran nombre, apellido y foto (sin teléfono ni id)');
select ok(
  exists (select 1 from public.paginas_publicas() where slug = 'prueba-b')
  and not exists (select 1 from public.paginas_publicas() where slug in ('prueba-a', 'prueba-c')),
  'paginas_publicas (sitemap) lista solo páginas encendidas de espacios activos');

-- ---------- enviar_solicitud_web sin secreto configurado ----------
select throws_ok(
  $$select public.enviar_solicitud_web(null, null, 'prueba-b', 'contacto', 'X', '', 'x@x.test', '', null, 'hola', true, null, null)$$,
  '42501', 'No autorizado.', 'enviar_solicitud_web rechaza si el servidor no tiene secreto configurado');

-- Configura el secreto (como haría el dueño del proyecto en Vault).
reset role;
do $$ begin perform vault.create_secret('secreto-de-prueba', 'formulario_secreto'); end $$;
set local role anon;

select throws_ok(
  $$select public.enviar_solicitud_web(null, null, 'prueba-b', 'contacto', 'X', '', 'x@x.test', '', null, 'hola', true, null, null)$$,
  '42501', 'No autorizado.', 'enviar_solicitud_web rechaza sin secreto');
select throws_ok(
  $$select public.enviar_solicitud_web('adivinado', null, 'prueba-b', 'contacto', 'X', '', 'x@x.test', '', null, 'hola', true, null, null)$$,
  '42501', 'No autorizado.', 'enviar_solicitud_web rechaza un secreto equivocado');
select throws_ok(
  $$select public.enviar_solicitud_web('secreto-de-prueba', 'h1', 'prueba-a', 'contacto', 'X', '', 'x@x.test', '', null, 'hola', true, null, null)$$,
  'P0002', null, 'enviar_solicitud_web rechaza una página apagada');
select throws_ok(
  $$select public.enviar_solicitud_web('secreto-de-prueba', 'h1', 'prueba-c', 'contacto', 'X', '', 'x@x.test', '', null, 'hola', true, null, null)$$,
  'P0002', null, 'enviar_solicitud_web rechaza un espacio suspendido');
select throws_ok(
  $$select public.enviar_solicitud_web('secreto-de-prueba', 'h1', 'prueba-b', 'contacto', 'X', '', 'x@x.test', '', null, 'hola', false, null, null)$$,
  '22023', null, 'enviar_solicitud_web exige la autorización de datos');
select throws_ok(
  $$select public.enviar_solicitud_web('secreto-de-prueba', 'h1', 'prueba-b', 'contacto', 'X', '', '', '', null, 'hola', true, null, null)$$,
  '22023', null, 'enviar_solicitud_web exige un correo o un teléfono');
select throws_ok(
  $$select public.enviar_solicitud_web('secreto-de-prueba', 'h1', 'prueba-b', 'contacto', 'X', '', 'no-es-correo', '', null, 'hola', true, null, null)$$,
  '22023', null, 'enviar_solicitud_web valida el correo');
select throws_ok(
  $$select public.enviar_solicitud_web('secreto-de-prueba', 'h1', 'prueba-b', 'spam', 'X', '', 'x@x.test', '', null, 'hola', true, null, null)$$,
  '22023', null, 'enviar_solicitud_web valida el tipo');
select isnt(
  public.enviar_solicitud_web('secreto-de-prueba', 'h1', 'prueba-b', 'registro', 'Nueva', 'Persona', 'nueva@x.test', '', 'fuerza',
                              'hola', true, null, null),
  null, 'enviar_solicitud_web con el secreto crea la solicitud');
select throws_ok(
  $$select public.enviar_solicitud_web('secreto-de-prueba', 'h2', 'prueba-b', 'contacto', 'Nueva', '', 'NUEVA@x.test', '', null, 'otra vez', true, null, null)$$,
  '54000', null, 'La misma persona no puede mandar otra mientras la primera está sin atender');
-- Ni siquiera tiene permiso sobre la tabla (20261206210000): solo entra por enviar_solicitud_web.
select throws_ok('select 1 from public.solicitudes', '42501', null, 'anon sigue sin poder leer las solicitudes que creó');

-- ---------- Webhook de Telegram sin secreto ----------
select throws_ok($$select public.vincular_telegram('adivinado', 'codigo', 123)$$,
  '42501', null, 'anon no puede llamar vincular_telegram (solo la usa telegram_procesar)');
select is(public.telegram_procesar('adivinado', '{"message": {"chat": {"id": 1, "type": "private"}, "text": "/hoy"}}'),
  'no_autorizado', 'telegram_procesar no hace nada sin el secreto');
select is(public.telegram_preparar_archivo('adivinado', '{}'), '{}'::jsonb, 'telegram_preparar_archivo no hace nada sin el secreto');

-- ============================================================
-- Como postgres: la solicitud quedó en B con lo justo
-- ============================================================
reset role;
reset request.jwt.claims;
select is(
  (select count(*)::int from public.solicitudes where organizacion_id = pruebas.org('prueba-b')
     and correo = 'nueva@x.test' and autoriza_datos_en is not null and origen = 'h1' and estado = 'nueva'),
  1, 'La solicitud llegó al espacio B, con la autorización y la huella de origen');

select * from finish();
rollback;
