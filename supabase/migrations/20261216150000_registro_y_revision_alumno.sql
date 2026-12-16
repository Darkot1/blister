-- ============================================================
-- El alumno registra su entreno y su revisión semanal desde /alumno
--
-- Registro del entreno:
--   1. En /alumno, "Registrar mi entreno" llama empezar_mi_entreno(alumno): usa la sesión de
--      hoy si el entrenador la agendó, o crea una con el día que le toca (el mismo que ve).
--   2. Apunta peso y repeticiones de cada serie con guardar_mi_entreno(); al terminar, la marca
--      completada. El entrenador la ve como cualquier sesión, en Sesiones y en Progreso.
--   El alumno solo toca sesiones que él empezó (registrada_por_alumno) y solo mientras siguen
--   en curso. No recibe políticas RLS: todo pasa por estas funciones.
--
-- Revisión semanal:
--   Una por semana (lunes a domingo, en la zona horaria del espacio): sueño, alimentación y
--   energía de 1 a 5, peso opcional y un comentario. El peso entra también como medición, así
--   aparece en la curva de peso del entrenador. Volver a enviarla en la misma semana la corrige.
-- ============================================================

-- ---------- Sesiones que registra el alumno ----------
alter table public.sesiones
  add column registrada_por_alumno boolean not null default false,
  add column comentario_alumno text check (comentario_alumno is null or char_length(comentario_alumno) <= 1000);

comment on column public.sesiones.registrada_por_alumno is
  'true si el alumno la registró (o la empezó) desde su vista. Solo esas puede editar él.';
comment on column public.sesiones.comentario_alumno is
  'Lo que el alumno escribió al terminar el entreno. Aparte de notas, que son del equipo.';

-- ---------- Revisiones semanales ----------
create table public.revisiones_semanales (
  id              uuid primary key default gen_random_uuid(),
  organizacion_id uuid not null references public.organizaciones(id) on delete cascade,
  alumno_id       uuid not null,
  semana          date not null check (extract(isodow from semana) = 1),  -- el lunes de esa semana
  sueno           smallint not null check (sueno between 1 and 5),
  alimentacion    smallint not null check (alimentacion between 1 and 5),
  energia         smallint not null check (energia between 1 and 5),
  peso_kg         numeric(6,2) check (peso_kg is null or peso_kg between 20 and 400),
  medicion_id     uuid references public.mediciones(id) on delete set null,
  comentario      text check (comentario is null or char_length(comentario) <= 1000),
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now(),
  foreign key (alumno_id, organizacion_id) references public.alumnos(id, organizacion_id) on delete cascade,
  unique (alumno_id, semana)
);
create index revisiones_semanales_alumno_idx on public.revisiones_semanales (alumno_id, semana desc);

alter table public.revisiones_semanales enable row level security;
-- El equipo la lee; nadie la escribe por la API: solo guardar_mi_revision().
create policy revisiones_lectura on public.revisiones_semanales for select to authenticated
  using (public.acceso_alumno(alumno_id));
revoke all on public.revisiones_semanales from anon;
revoke insert, update, delete, truncate, references, trigger on public.revisiones_semanales from authenticated;

create trigger trg_revisiones_semanales_auditoria after insert or update or delete on public.revisiones_semanales
  for each row execute function public.auditar_cambio();

-- ============================================================
-- Funciones
-- ============================================================

/** El alumno de esta cuenta, si es suyo, no está archivado y su espacio está activo. Interna. */
create or replace function public.alumno_de_mi_cuenta(p_alumno_id uuid)
returns public.alumnos
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_alumno public.alumnos;
begin
  select a.* into v_alumno
    from public.alumnos a
    join public.organizaciones o on o.id = a.organizacion_id
   where a.id = p_alumno_id
     and a.usuario_id = (select auth.uid())
     and a.estado <> 'archivado'
     and o.estado = 'activo';
  if v_alumno.id is null then
    raise exception 'No autorizado.' using errcode = '42501';
  end if;
  return v_alumno;
end;
$$;
revoke execute on function public.alumno_de_mi_cuenta(uuid) from public, anon, authenticated;

/** El lunes de la semana en curso, en la zona horaria del espacio del alumno. Interna. */
create or replace function public.semana_del_alumno(p_alumno_id uuid)
returns date
language sql stable security definer set search_path = ''
as $$
  select date_trunc('week', now() at time zone o.zona_horaria)::date
    from public.alumnos a join public.organizaciones o on o.id = a.organizacion_id
   where a.id = p_alumno_id;
$$;
revoke execute on function public.semana_del_alumno(uuid) from public, anon, authenticated;

/**
 * Empieza (o retoma) el entreno de hoy y devuelve la sesión.
 * El día es el mismo que muestra mi_plan_de_hoy(): la sesión agendada hoy, o el que le toca.
 */
create or replace function public.empezar_mi_entreno(p_alumno_id uuid)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_alumno public.alumnos := public.alumno_de_mi_cuenta(p_alumno_id);
  v_zona   text;
  v_plan   public.planes;
  v_sesion public.sesiones;
  v_dia    uuid;
  v_id     uuid;
begin
  -- Dos toques seguidos no crean dos sesiones.
  perform pg_advisory_xact_lock(hashtextextended('entreno:' || v_alumno.id::text, 0));

  select o.zona_horaria into v_zona from public.organizaciones o where o.id = v_alumno.organizacion_id;
  select * into v_plan from public.planes p where p.alumno_id = v_alumno.id and p.estado = 'activo' limit 1;
  if v_plan.id is null then
    raise exception 'Tu entrenador todavía no te asigna un plan.' using errcode = 'P0001';
  end if;

  select s.* into v_sesion from public.sesiones s
   where s.plan_id = v_plan.id and s.plan_dia_id is not null
     and s.estado in ('programada', 'en_curso', 'completada')
     and (s.programada_para at time zone v_zona)::date = (now() at time zone v_zona)::date
   order by s.programada_para limit 1;

  if v_sesion.id is not null then
    if v_sesion.estado = 'completada' then
      if v_sesion.registrada_por_alumno then
        return v_sesion.id;
      end if;
      raise exception 'Tu entrenador ya registró el entreno de hoy.' using errcode = 'P0001';
    end if;
    -- Si el entrenador ya lo está apuntando (en persona), no se pisan.
    if v_sesion.estado = 'en_curso' and not v_sesion.registrada_por_alumno then
      raise exception 'Tu entrenador está registrando el entreno de hoy.' using errcode = 'P0001';
    end if;
    update public.sesiones
       set estado = 'en_curso', iniciada_en = coalesce(iniciada_en, now()),
           registrada_por_alumno = true, actualizado_en = now()
     where id = v_sesion.id;
    return v_sesion.id;
  end if;

  v_dia := public.siguiente_dia_plan_tg(v_alumno.id);
  if v_dia is null then
    raise exception 'Tu plan aún no tiene días.' using errcode = 'P0001';
  end if;
  v_id := public.iniciar_sesion_desde_plan(v_dia, now());
  update public.sesiones
     set estado = 'en_curso', iniciada_en = now(), registrada_por_alumno = true, actualizado_en = now()
   where id = v_id;
  return v_id;
end;
$$;
revoke execute on function public.empezar_mi_entreno(uuid) from public, anon;
grant execute on function public.empezar_mi_entreno(uuid) to authenticated;

/** Una sesión que el alumno registró: ejercicios con lo que pedía el plan y sus series. */
create or replace function public.mi_entreno(p_sesion_id uuid)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_sesion public.sesiones;
begin
  select s.* into v_sesion from public.sesiones s where s.id = p_sesion_id and s.registrada_por_alumno;
  if v_sesion.id is null then
    raise exception 'No autorizado.' using errcode = '42501';
  end if;
  perform public.alumno_de_mi_cuenta(v_sesion.alumno_id);

  return jsonb_build_object(
    'id', v_sesion.id,
    'alumno_id', v_sesion.alumno_id,
    'estado', v_sesion.estado,
    'completada_en', v_sesion.completada_en,
    'rpe', v_sesion.rpe_sesion,
    'comentario', v_sesion.comentario_alumno,
    'dia', (select d.nombre from public.plan_dias d where d.id = v_sesion.plan_dia_id),
    'ejercicios', (select coalesce(jsonb_agg(jsonb_build_object(
        'id', se.id,
        'nombre', e.nombre,
        'video_url', e.video_url,
        'instrucciones', e.instrucciones,
        'prescripcion', se.prescripcion,
        'series', (select coalesce(jsonb_agg(jsonb_build_object(
              'id', ss.id, 'numero_serie', ss.numero_serie, 'peso', ss.peso, 'unidad_peso', ss.unidad_peso,
              'repeticiones', ss.repeticiones, 'completada', ss.completada) order by ss.numero_serie), '[]'::jsonb)
            from public.sesion_series ss where ss.sesion_ejercicio_id = se.id)
      ) order by se.orden, se.id), '[]'::jsonb)
      from public.sesion_ejercicios se join public.ejercicios e on e.id = se.ejercicio_id
     where se.sesion_id = v_sesion.id)
  );
end;
$$;
revoke execute on function public.mi_entreno(uuid) from public, anon;
grant execute on function public.mi_entreno(uuid) to authenticated;

/**
 * Guarda las series del entreno: [{id, peso, repeticiones, completada}]. Con p_terminar, lo cierra.
 * Solo series de esta sesión, y solo mientras sigue en curso.
 */
create or replace function public.guardar_mi_entreno(
  p_sesion_id  uuid,
  p_series     jsonb,
  p_terminar   boolean default false,
  p_rpe        numeric default null,
  p_comentario text default null
)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_sesion     public.sesiones;
  v_comentario text := nullif(trim(coalesce(p_comentario, '')), '');
begin
  select s.* into v_sesion from public.sesiones s
   where s.id = p_sesion_id and s.registrada_por_alumno
   for update;
  if v_sesion.id is null then
    raise exception 'No autorizado.' using errcode = '42501';
  end if;
  perform public.alumno_de_mi_cuenta(v_sesion.alumno_id);
  if v_sesion.estado <> 'en_curso' then
    raise exception 'Este entreno ya está cerrado.' using errcode = 'P0001';
  end if;

  if jsonb_typeof(coalesce(p_series, '[]'::jsonb)) <> 'array' or jsonb_array_length(coalesce(p_series, '[]'::jsonb)) > 300 then
    raise exception 'Datos de series no válidos.' using errcode = '22023';
  end if;
  if exists (select 1 from jsonb_to_recordset(coalesce(p_series, '[]'::jsonb))
                    as x(id uuid, peso numeric, repeticiones integer, completada boolean)
              where x.id is null or x.peso < 0 or x.peso > 2000 or x.repeticiones < 0 or x.repeticiones > 1000) then
    raise exception 'Revisa los pesos y las repeticiones.' using errcode = '22023';
  end if;
  if p_rpe is not null and (p_rpe < 0 or p_rpe > 10) then
    raise exception 'El esfuerzo va de 0 a 10.' using errcode = '22023';
  end if;
  if char_length(v_comentario) > 1000 then
    raise exception 'El comentario es muy largo.' using errcode = '22023';
  end if;

  update public.sesion_series ss
     set peso = x.peso, repeticiones = x.repeticiones, completada = coalesce(x.completada, false)
    from jsonb_to_recordset(coalesce(p_series, '[]'::jsonb)) as x(id uuid, peso numeric, repeticiones integer, completada boolean),
         public.sesion_ejercicios se
   where ss.id = x.id and se.id = ss.sesion_ejercicio_id and se.sesion_id = v_sesion.id;

  update public.sesiones
     set comentario_alumno = v_comentario,
         rpe_sesion = coalesce(p_rpe, rpe_sesion),
         estado = case when p_terminar then 'completada' else estado end,
         completada_en = case when p_terminar then now() else completada_en end,
         iniciada_en = coalesce(iniciada_en, now()),
         actualizado_en = now()
   where id = v_sesion.id;

  -- Como al terminar desde el panel: la cita de esta sesión también queda completada.
  if p_terminar then
    update public.citas
       set estado = 'completada', actualizado_en = now()
     where sesion_id = v_sesion.id and estado in ('programada', 'confirmada');
  end if;
end;
$$;
revoke execute on function public.guardar_mi_entreno(uuid, jsonb, boolean, numeric, text) from public, anon;
grant execute on function public.guardar_mi_entreno(uuid, jsonb, boolean, numeric, text) to authenticated;

/** La revisión de esta semana, si ya la envió. */
create or replace function public.mi_revision_semanal(p_alumno_id uuid)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_alumno public.alumnos := public.alumno_de_mi_cuenta(p_alumno_id);
  v_semana date := public.semana_del_alumno(v_alumno.id);
begin
  return jsonb_build_object(
    'alumno_id', v_alumno.id,
    'nombres', v_alumno.nombres,
    'semana', v_semana,
    'revision', (select jsonb_build_object('sueno', r.sueno, 'alimentacion', r.alimentacion, 'energia', r.energia,
                                           'peso_kg', r.peso_kg, 'comentario', r.comentario)
                   from public.revisiones_semanales r where r.alumno_id = v_alumno.id and r.semana = v_semana));
end;
$$;
revoke execute on function public.mi_revision_semanal(uuid) from public, anon;
grant execute on function public.mi_revision_semanal(uuid) to authenticated;

/** Envía (o corrige) la revisión de esta semana. El peso entra también como medición. */
create or replace function public.guardar_mi_revision(
  p_alumno_id    uuid,
  p_sueno        integer,
  p_alimentacion integer,
  p_energia      integer,
  p_peso_kg      numeric default null,
  p_comentario   text default null
)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_alumno     public.alumnos := public.alumno_de_mi_cuenta(p_alumno_id);
  v_semana     date := public.semana_del_alumno(v_alumno.id);
  v_comentario text := nullif(trim(coalesce(p_comentario, '')), '');
  v_anterior   public.revisiones_semanales;
  v_medicion   uuid;
begin
  if p_sueno not between 1 and 5 or p_alimentacion not between 1 and 5 or p_energia not between 1 and 5
     or p_sueno is null or p_alimentacion is null or p_energia is null then
    raise exception 'Elige un valor del 1 al 5 en cada pregunta.' using errcode = '22023';
  end if;
  if p_peso_kg is not null and (p_peso_kg < 20 or p_peso_kg > 400) then
    raise exception 'Revisa el peso: va en kilos.' using errcode = '22023';
  end if;
  if char_length(v_comentario) > 1000 then
    raise exception 'El comentario es muy largo.' using errcode = '22023';
  end if;

  -- Dos envíos seguidos no dejan dos mediciones.
  perform pg_advisory_xact_lock(hashtextextended('revision:' || v_alumno.id::text, 0));
  select * into v_anterior from public.revisiones_semanales r where r.alumno_id = v_alumno.id and r.semana = v_semana;
  v_medicion := v_anterior.medicion_id;

  if p_peso_kg is null then
    if v_medicion is not null then
      delete from public.mediciones where id = v_medicion;
      v_medicion := null;
    end if;
  elsif v_medicion is not null and exists (select 1 from public.mediciones m where m.id = v_medicion) then
    update public.mediciones set peso_kg = p_peso_kg, medido_en = now() where id = v_medicion;
  else
    insert into public.mediciones (alumno_id, registrado_por, peso_kg, notas)
    values (v_alumno.id, (select auth.uid()), p_peso_kg, 'Revisión semanal')
    returning id into v_medicion;
  end if;

  insert into public.revisiones_semanales
    (organizacion_id, alumno_id, semana, sueno, alimentacion, energia, peso_kg, medicion_id, comentario)
  values
    (v_alumno.organizacion_id, v_alumno.id, v_semana, p_sueno, p_alimentacion, p_energia, p_peso_kg, v_medicion, v_comentario)
  on conflict (alumno_id, semana) do update
     set sueno = excluded.sueno, alimentacion = excluded.alimentacion, energia = excluded.energia,
         peso_kg = excluded.peso_kg, medicion_id = excluded.medicion_id, comentario = excluded.comentario,
         actualizado_en = now();
end;
$$;
revoke execute on function public.guardar_mi_revision(uuid, integer, integer, integer, numeric, text) from public, anon;
grant execute on function public.guardar_mi_revision(uuid, integer, integer, integer, numeric, text) to authenticated;

-- ---------- mi_plan_de_hoy: también dice si ya registró hoy y si ya envió la revisión ----------
-- Igual que en 20261215230000, salvo las claves nuevas 'entreno' y 'revision_semana'.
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
      -- Nuevo: el entreno de hoy que registró él, si lo hay.
      'entreno', (select jsonb_build_object('id', s.id, 'estado', s.estado) from public.sesiones s
                   where s.alumno_id = v_alumno.id and s.registrada_por_alumno
                     and s.estado in ('en_curso', 'completada')
                     and (s.programada_para at time zone v_alumno.zona_horaria)::date = (now() at time zone v_alumno.zona_horaria)::date
                   order by s.programada_para desc limit 1),
      -- Nuevo: si ya envió la revisión de esta semana.
      'revision_semana', exists (select 1 from public.revisiones_semanales r
                                  where r.alumno_id = v_alumno.id
                                    and r.semana = date_trunc('week', now() at time zone v_alumno.zona_horaria)::date),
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
