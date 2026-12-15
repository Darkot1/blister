-- ============================================================
-- Vista del alumno: el alumno entra con su propia cuenta y ve su plan de hoy
--
-- Flujo:
--   1. El entrenador genera un enlace de acceso (/alumno/acceso/<token>), de un solo uso.
--   2. El alumno abre el enlace, pide un enlace de ingreso a su correo y entra.
--      Su cuenta se crea marcada como alumno (metadato rol = 'alumno'), así que NO se le
--      crea un espacio de trabajo propio.
--   3. Con la sesión abierta, vincular_alumno(token) pone alumnos.usuario_id = su usuario.
--   4. En /alumno lee su plan con mi_plan_de_hoy(): solo lectura, solo lo suyo.
--
-- El alumno no recibe políticas RLS nuevas sobre las tablas del entrenador: todo lo que ve
-- sale de mi_plan_de_hoy(), que arma la respuesta campo por campo.
-- El token viaja una sola vez al entrenador; en la base solo queda su sha256.
-- ============================================================

-- ---------- Enlaces de acceso ----------
create table public.accesos_alumno (
  id              uuid primary key default gen_random_uuid(),
  organizacion_id uuid not null references public.organizaciones(id) on delete cascade,
  alumno_id       uuid not null,
  token_hash      text not null unique,
  estado          text not null default 'pendiente'
                    check (estado in ('pendiente', 'usado', 'anulado')),
  creado_por      uuid references public.perfiles(id) on delete set null,
  creado_en       timestamptz not null default now(),
  vence_en        timestamptz not null default now() + interval '7 days',
  usado_en        timestamptz,
  usado_por       uuid references public.perfiles(id) on delete set null,
  foreign key (alumno_id, organizacion_id) references public.alumnos(id, organizacion_id) on delete cascade,
  check ((estado = 'usado') = (usado_en is not null))
);
create index accesos_alumno_alumno_idx on public.accesos_alumno (alumno_id, creado_en desc);
-- Un solo enlace pendiente por alumno.
create unique index accesos_alumno_un_pendiente on public.accesos_alumno (alumno_id) where estado = 'pendiente';

-- Una cuenta es, a lo sumo, un alumno por espacio.
create unique index alumnos_un_usuario_por_espacio
  on public.alumnos (usuario_id, organizacion_id) where usuario_id is not null;

alter table public.accesos_alumno enable row level security;
create policy accesos_lectura on public.accesos_alumno for select to authenticated
  using (public.acceso_alumno(alumno_id));
revoke all on public.accesos_alumno from anon;
revoke insert, update, delete, truncate, references, trigger on public.accesos_alumno from authenticated;

create trigger trg_accesos_alumno_auditoria after insert or update or delete on public.accesos_alumno
  for each row execute function public.auditar_cambio();

-- ---------- alumnos.usuario_id solo se llena con un enlace ----------
-- El equipo puede editar al alumno (RLS alumnos_editar), pero no apuntarlo a la cuenta de
-- otra persona: un usuario_id nuevo solo entra por vincular_alumno(). Quitarlo (null) sí se
-- permite, y así sigue funcionando el "on delete set null" desde perfiles.
create or replace function public.alumno_usuario_solo_por_enlace()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if new.usuario_id is not null
     and new.usuario_id is distinct from (case when tg_op = 'UPDATE' then old.usuario_id end)
     and coalesce(current_setting('blister.vinculando_alumno', true), '') <> 'si' then
    raise exception 'La cuenta del alumno solo se conecta con su enlace de acceso.' using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke execute on function public.alumno_usuario_solo_por_enlace() from public, anon, authenticated;

create trigger alumno_usuario_solo_por_enlace before insert or update of usuario_id on public.alumnos
  for each row execute function public.alumno_usuario_solo_por_enlace();

-- ---------- Registro: una cuenta de alumno no recibe espacio propio ----------
-- Igual que 20261008000650, salvo el bloque marcado. El metadato lo pone quien se registra:
-- solo sirve para NO crearse un espacio, nunca da acceso a nada.
create or replace function public.crear_perfil_nuevo_usuario()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  m          jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_completo text  := trim(coalesce(m ->> 'full_name', m ->> 'name', ''));
  v_nombres  text;
  v_apellidos text;
  v_org_id   uuid;
begin
  v_nombres := coalesce(
    nullif(trim(m ->> 'nombres'), ''),
    nullif(trim(m ->> 'given_name'), ''),
    nullif(split_part(v_completo, ' ', 1), ''),
    ''
  );
  v_apellidos := coalesce(
    nullif(trim(m ->> 'apellidos'), ''),
    nullif(trim(m ->> 'family_name'), ''),
    nullif(trim(substr(v_completo, length(split_part(v_completo, ' ', 1)) + 2)), ''),
    ''
  );

  insert into public.perfiles (id, nombres, apellidos, avatar_url)
  values (new.id, v_nombres, v_apellidos, coalesce(m ->> 'avatar_url', m ->> 'picture'))
  on conflict (id) do nothing;

  -- Nuevo: la cuenta de un alumno no es la de un entrenador.
  if m ->> 'rol' = 'alumno' then
    return new;
  end if;

  insert into public.organizaciones (nombre, slug)
  values (
    case when v_nombres = '' then 'Mi espacio' else 'Espacio de ' || v_nombres end,
    'u-' || substr(replace(new.id::text, '-', ''), 1, 16)
  )
  returning id into v_org_id;

  insert into public.miembros_organizacion (organizacion_id, usuario_id, rol)
  values (v_org_id, new.id, 'propietario');

  return new;
end;
$$;
revoke execute on function public.crear_perfil_nuevo_usuario() from authenticated, anon, public;

-- ============================================================
-- Funciones
-- ============================================================

/** El entrenador genera el enlace de acceso. Anula el pendiente anterior y devuelve el token UNA vez. */
create or replace function public.crear_enlace_acceso_alumno(p_alumno_id uuid)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  v_alumno public.alumnos;
  v_token  text := encode(extensions.gen_random_bytes(24), 'hex');
begin
  if (select auth.uid()) is null or not public.acceso_alumno(p_alumno_id) then
    raise exception 'No autorizado.' using errcode = '42501';
  end if;
  select * into v_alumno from public.alumnos a where a.id = p_alumno_id and a.estado <> 'archivado';
  if v_alumno.id is null then
    raise exception 'Este alumno no está activo.' using errcode = 'P0002';
  end if;
  if v_alumno.usuario_id is not null then
    raise exception 'Este alumno ya tiene su cuenta conectada.' using errcode = 'P0002';
  end if;

  update public.accesos_alumno set estado = 'anulado'
   where alumno_id = p_alumno_id and estado = 'pendiente';

  insert into public.accesos_alumno (organizacion_id, alumno_id, token_hash, creado_por)
  values (v_alumno.organizacion_id, p_alumno_id, encode(extensions.digest(v_token, 'sha256'), 'hex'), (select auth.uid()));

  return v_token;
end;
$$;
revoke execute on function public.crear_enlace_acceso_alumno(uuid) from public, anon;
grant execute on function public.crear_enlace_acceso_alumno(uuid) to authenticated;

/**
 * El alumno, con su sesión abierta, usa el enlace. Devuelve el nombre del espacio.
 * Errores: P0002 enlace inválido, vencido o ya usado; 23505 esta cuenta ya es otro alumno del espacio.
 */
create or replace function public.vincular_alumno(p_token text)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid    uuid := (select auth.uid());
  v_acceso public.accesos_alumno;
  v_alumno public.alumnos;
begin
  if v_uid is null then
    raise exception 'No autorizado.' using errcode = '42501';
  end if;
  if p_token is null or p_token !~ '^[0-9a-f]{48}$' then
    raise exception 'Este enlace no es válido.' using errcode = 'P0002';
  end if;

  select * into v_acceso from public.accesos_alumno
   where token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex')
   for update;
  if v_acceso.id is null or v_acceso.estado <> 'pendiente' or v_acceso.vence_en < now() then
    raise exception 'Este enlace ya no sirve. Pídele uno nuevo a tu entrenador.' using errcode = 'P0002';
  end if;

  select * into v_alumno from public.alumnos where id = v_acceso.alumno_id for update;
  if v_alumno.estado = 'archivado' or v_alumno.usuario_id is not null then
    raise exception 'Este enlace ya no sirve. Pídele uno nuevo a tu entrenador.' using errcode = 'P0002';
  end if;
  if exists (select 1 from public.alumnos a
              where a.usuario_id = v_uid and a.organizacion_id = v_alumno.organizacion_id) then
    raise exception 'Tu cuenta ya está conectada a otro alumno de este entrenador.' using errcode = '23505';
  end if;

  perform set_config('blister.vinculando_alumno', 'si', true);
  update public.alumnos set usuario_id = v_uid where id = v_alumno.id;
  perform set_config('blister.vinculando_alumno', '', true);

  update public.accesos_alumno set estado = 'usado', usado_en = now(), usado_por = v_uid
   where id = v_acceso.id;

  return (select o.nombre from public.organizaciones o where o.id = v_alumno.organizacion_id);
end;
$$;
revoke execute on function public.vincular_alumno(text) from public, anon;
grant execute on function public.vincular_alumno(text) to authenticated;

/**
 * Lo que ve el alumno: por cada espacio donde está conectado, su plan activo y el día que le
 * toca hoy. "Hoy" es el día de la sesión agendada para hoy (en la zona del espacio); si no
 * hay, el siguiente del plan (siguiente_dia_plan_tg, como en el bot y en la app).
 * Solo campos pensados para el alumno: sin notas internas del entrenador ni datos de salud.
 */
create or replace function public.mi_plan_de_hoy()
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_uid       uuid := (select auth.uid());
  v_alumno    record;
  v_plan      public.planes;
  v_dia       uuid;
  v_resultado jsonb := '[]'::jsonb;
begin
  if v_uid is null then
    raise exception 'No autorizado.' using errcode = '42501';
  end if;

  for v_alumno in
    select a.id, a.nombres, o.nombre as espacio, o.zona_horaria
      from public.alumnos a
      join public.organizaciones o on o.id = a.organizacion_id
     where a.usuario_id = v_uid and a.estado <> 'archivado' and o.estado = 'activo'
     order by a.creado_en
  loop
    select * into v_plan from public.planes p where p.alumno_id = v_alumno.id and p.estado = 'activo' limit 1;
    v_dia := null;
    if v_plan.id is not null then
      select s.plan_dia_id into v_dia from public.sesiones s
       where s.plan_id = v_plan.id and s.plan_dia_id is not null
         and s.estado in ('programada', 'en_curso', 'completada')
         and (s.programada_para at time zone v_alumno.zona_horaria)::date = (now() at time zone v_alumno.zona_horaria)::date
       order by s.programada_para limit 1;
      v_dia := coalesce(v_dia, public.siguiente_dia_plan_tg(v_alumno.id));
    end if;

    v_resultado := v_resultado || jsonb_build_array(jsonb_build_object(
      'alumno_id', v_alumno.id,
      'nombres', v_alumno.nombres,
      'espacio', v_alumno.espacio,
      'plan', case when v_plan.id is null then null else jsonb_build_object(
        'nombre', v_plan.nombre,
        'descripcion', v_plan.descripcion,
        'dias', (select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'nombre', d.nombre, 'hoy', d.id = v_dia) order by d.orden), '[]'::jsonb)
                   from public.plan_dias d where d.plan_id = v_plan.id),
        'hoy', (select jsonb_build_object(
                  'nombre', d.nombre,
                  'descripcion', d.descripcion,
                  'bloques', (select coalesce(jsonb_agg(jsonb_build_object(
                                 'nombre', b.nombre, 'tipo', b.tipo, 'rondas', b.rondas,
                                 'descanso_segundos', b.descanso_segundos, 'notas', b.notas,
                                 'ejercicios', (select coalesce(jsonb_agg(jsonb_build_object(
                                     'nombre', e.nombre, 'instrucciones', e.instrucciones, 'video_url', e.video_url,
                                     'series', pe.series, 'repeticiones', pe.repeticiones,
                                     'peso', pe.peso, 'unidad_peso', pe.unidad_peso,
                                     'descanso_segundos', pe.descanso_segundos, 'tempo', pe.tempo,
                                     'rir', pe.rir, 'rpe', pe.rpe, 'notas', pe.notas) order by pe.orden), '[]'::jsonb)
                                   from public.plan_ejercicios pe join public.ejercicios e on e.id = pe.ejercicio_id
                                  where pe.plan_bloque_id = b.id)) order by b.orden), '[]'::jsonb)
                               from public.plan_bloques b where b.plan_dia_id = d.id))
                  from public.plan_dias d where d.id = v_dia)
      ) end));
  end loop;

  return v_resultado;
end;
$$;
revoke execute on function public.mi_plan_de_hoy() from public, anon;
grant execute on function public.mi_plan_de_hoy() to authenticated;
