-- ============================================================
-- Reglas estructurales de seguridad (valen para cualquier tabla o
-- función futura, no solo para las de hoy).
-- ============================================================
begin;
create extension if not exists pgtap with schema extensions;
select plan(11);

-- 11. Los cambios en el historial de salud quedan auditados (quién y qué había antes): un asistente
--     puede editar una lesión aunque no pueda borrarla, y el cambio no puede pasar sin rastro.
select has_trigger('public', 'condiciones_alumno', 'trg_condiciones_alumno_auditoria',
  'condiciones_alumno registra en auditoría cada alta, cambio y borrado');

-- 8. anon no tiene privilegios sobre ninguna tabla de public: los visitantes entran solo por
--    funciones security definer. Si falla, a una tabla nueva le faltó el revoke (o falta el default).
select is_empty(
  $$ select table_name || ':' || privilege_type from information_schema.role_table_grants
     where table_schema = 'public' and grantee = 'anon' $$,
  'anon no tiene privilegios sobre las tablas de public'
);

-- 9. Nadie de la API puede vaciar una tabla: TRUNCATE se salta RLS.
select is_empty(
  $$ select table_name || ':' || grantee from information_schema.role_table_grants
     where table_schema = 'public' and privilege_type = 'TRUNCATE' and grantee in ('anon', 'authenticated') $$,
  'anon y authenticated no pueden hacer TRUNCATE en public'
);

-- 10. Una lesión no puede pasar a otro alumno (tampoco con un PATCH directo).
select has_trigger('public', 'condiciones_alumno', 'condicion_sin_cambio_de_alumno',
  'condiciones_alumno impide cambiar el alumno de una condición');

-- 1. RLS activado en todas las tablas de public.
select is_empty(
  $$ select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relkind in ('r', 'p') and not c.relrowsecurity $$,
  'Todas las tablas de public tienen RLS activado'
);

-- 2. Ninguna política de public aplica al rol PUBLIC ni a anon (todas son "to authenticated").
select is_empty(
  $$ select tablename || '.' || policyname from pg_policies
     where schemaname = 'public' and (roles && array['public', 'anon']::name[]) $$,
  'Ninguna política de public se aplica a anon ni a PUBLIC'
);

-- 3. Las vistas de public (si las hay) son security_invoker: si no, saltan RLS.
select is_empty(
  $$ select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relkind in ('v', 'm')
       and not coalesce('security_invoker=true' = any(c.reloptions), false) $$,
  'No hay vistas en public que salten RLS'
);

-- 4. Toda función security definer de public fija search_path.
select is_empty(
  $$ select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.prosecdef
       and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%') $$,
  'Las funciones security definer de public fijan search_path'
);

-- 5. anon solo puede ejecutar las funciones security definer pensadas para visitantes sin sesión
--    (página pública, formulario y ficha de ingreso con secreto, webhook de Telegram con secreto).
select is_empty(
  $$ select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.prosecdef
       and has_function_privilege('anon', p.oid, 'execute')
       and p.proname not in ('pagina_publica', 'paginas_publicas', 'enviar_solicitud_web',
                             'telegram_procesar', 'telegram_preparar_archivo',
                             'telegram_confirmar_foto', 'subida_telegram_valida',
                             'ver_ingreso_web', 'completar_ingreso_web') $$,
  'anon no puede ejecutar funciones security definer fuera de la lista pública'
);

-- 6. Las funciones internas (registrar_solicitud, secreto_vault, enviar_telegram…) no son API.
select is_empty(
  $$ select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public'
       and p.proname in ('registrar_solicitud', 'secreto_vault', 'enviar_telegram', 'telegram_api',
                         'auditar_cambio', 'crear_perfil_nuevo_usuario', 'procesar_avisos_telegram',
                         'ingreso_por_token', 'fotos_rechazadas', 'fotos_respetan_autorizacion',
                         'alumno_usuario_solo_por_enlace', 'alumno_de_mi_cuenta', 'semana_del_alumno',
                         'ejercicios_equivalentes')
       and (has_function_privilege('anon', p.oid, 'execute')
            or has_function_privilege('authenticated', p.oid, 'execute')) $$,
  'Las funciones internas no las puede llamar ni anon ni authenticated'
);

-- 7. Control: en Supabase una función nueva de public la puede ejecutar anon salvo que se revoque
--    a mano. Si esto fallara, la regla 5 no estaría probando nada.
create function public.funcion_de_control() returns int language sql as $$ select 1 $$;
select ok(has_function_privilege('anon', 'public.funcion_de_control()', 'execute'),
  'Control: las funciones nuevas de public son ejecutables por anon por defecto (hay que revocar)');

select * from finish();
rollback;
