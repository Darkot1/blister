-- ============================================================
-- Reservas
--   * Cada entrenador abre en Ajustes sus horas libres de la semana (p. ej., lunes
--     de 6 a 10 a. m., turnos de 60 minutos).
--   * El alumno con la app ve los turnos libres de los próximos 14 días y reserva uno:
--     queda una cita normal en el calendario del entrenador, que recibe un aviso por
--     Telegram si lo tiene conectado. Si tiene Google Calendar, la cita pasa allá la
--     próxima vez que entra a Blister (como las del bot).
--   * Un turno ocupado por cualquier cita vigente del entrenador no se ofrece, y la
--     restricción citas_sin_cruce_entrenador impide reservar dos veces el mismo turno.
--   * Se reserva con al menos 3 horas de anticipación, hasta 3 reservas por venir a
--     la vez, y el alumno puede cancelar las suyas hasta 3 horas antes.
-- ============================================================


create table public.horarios_reserva (
  id               uuid primary key default gen_random_uuid(),
  organizacion_id  uuid not null references public.organizaciones(id) on delete cascade,
  entrenador_id    uuid not null,
  dia_semana       smallint not null check (dia_semana between 1 and 7),  -- ISO: 1 = lunes, 7 = domingo
  desde            time not null,
  hasta            time not null,
  duracion_minutos smallint not null default 60 check (duracion_minutos between 15 and 240),
  creado_en        timestamptz not null default now(),
  actualizado_en   timestamptz not null default now(),
  check (hasta > desde),
  check (hasta - desde >= make_interval(mins => duracion_minutos)),
  foreign key (organizacion_id, entrenador_id)
    references public.miembros_organizacion(organizacion_id, usuario_id) on delete cascade,
  -- Las franjas de un mismo entrenador y día no se cruzan.
  constraint horarios_reserva_sin_cruce exclude using gist (
    entrenador_id with =,
    dia_semana with =,
    tsrange(date '2000-01-01' + desde, date '2000-01-01' + hasta) with &&
  )
);

comment on table public.horarios_reserva is 'Horas libres de cada entrenador, por día de la semana, en las que sus alumnos pueden reservar.';

create index horarios_reserva_org_idx on public.horarios_reserva(organizacion_id);

create trigger trg_horarios_reserva_actualizado_en before update on public.horarios_reserva
  for each row execute function public.actualizar_marca_tiempo();
create trigger trg_horarios_reserva_auditoria after insert or update or delete on public.horarios_reserva
  for each row execute function public.auditar_cambio();

alter table public.horarios_reserva enable row level security;

-- El equipo ve los horarios del espacio.
create policy horarios_reserva_ver on public.horarios_reserva for select to authenticated
  using (public.es_miembro_org(organizacion_id));
-- Cada entrenador gestiona los suyos; propietario y admin, los de cualquiera.
create policy horarios_reserva_gestionar on public.horarios_reserva for all to authenticated
  using (
    (entrenador_id = (select auth.uid()) and public.tiene_rol_org(organizacion_id, array['propietario', 'admin', 'entrenador']))
    or public.tiene_rol_org(organizacion_id, array['propietario', 'admin'])
  )
  with check (
    (entrenador_id = (select auth.uid()) and public.tiene_rol_org(organizacion_id, array['propietario', 'admin', 'entrenador']))
    or public.tiene_rol_org(organizacion_id, array['propietario', 'admin'])
  );

revoke all on public.horarios_reserva from anon;
revoke truncate, references, trigger on public.horarios_reserva from authenticated;

-- Para distinguir en el calendario las citas que reservó el alumno.
alter table public.citas add column reservada_por_alumno boolean not null default false;
comment on column public.citas.reservada_por_alumno is 'La reservó el alumno desde su app (solo él puede cancelarla desde allá).';

-- ------------------------------------------------------------
-- Turnos libres (interna): los que un alumno de este espacio podría reservar.
-- ------------------------------------------------------------
create or replace function public.turnos_libres(p_alumno_id uuid)
returns table (entrenador_id uuid, inicia_en timestamptz, termina_en timestamptz)
language sql stable security definer set search_path = ''
as $$
  with esp as (
    select o.id, o.zona_horaria, (now() at time zone o.zona_horaria)::date as hoy
      from public.alumnos a join public.organizaciones o on o.id = a.organizacion_id
     where a.id = p_alumno_id
  ),
  candidatos as (
    select h.entrenador_id,
           ((d.dia + h.desde + make_interval(mins => h.duracion_minutos * n.k)) at time zone esp.zona_horaria) as inicia_en,
           make_interval(mins => h.duracion_minutos) as duracion
      from esp
      cross join lateral (select esp.hoy + g.k as dia from generate_series(0, 13) as g(k)) as d
      join public.horarios_reserva h
        on h.organizacion_id = esp.id and h.dia_semana = extract(isodow from d.dia)
      join public.miembros_organizacion m
        on m.organizacion_id = h.organizacion_id and m.usuario_id = h.entrenador_id
       and m.estado = 'activo' and m.rol in ('propietario', 'admin', 'entrenador')
      cross join lateral generate_series(
        0, floor(extract(epoch from (h.hasta - h.desde)) / 60 / h.duracion_minutos)::int - 1) as n(k)
  )
  select c.entrenador_id, c.inicia_en, c.inicia_en + c.duracion
    from candidatos c
   where c.inicia_en >= now() + interval '3 hours'
     -- Libre en la agenda del entrenador…
     and not exists (
       select 1 from public.citas x
        where x.entrenador_id = c.entrenador_id
          and x.estado not in ('cancelada', 'reprogramada', 'no_asistio')
          and tstzrange(x.inicia_en, x.termina_en) && tstzrange(c.inicia_en, c.inicia_en + c.duracion))
     -- …y en la del alumno.
     and not exists (
       select 1 from public.citas x
        where x.alumno_id = p_alumno_id
          and x.estado not in ('cancelada', 'reprogramada', 'no_asistio')
          and tstzrange(x.inicia_en, x.termina_en) && tstzrange(c.inicia_en, c.inicia_en + c.duracion))
   order by c.inicia_en, c.entrenador_id;
$$;
revoke execute on function public.turnos_libres(uuid) from public, anon, authenticated;

-- ------------------------------------------------------------
-- Lo que ve el alumno en «Reservar»: turnos libres, sus reservas y quién entrena.
-- ------------------------------------------------------------
create or replace function public.mis_turnos(p_alumno_id uuid)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_alumno public.alumnos;
begin
  v_alumno := public.alumno_de_mi_cuenta(p_alumno_id);

  return jsonb_build_object(
    'zona_horaria', (select o.zona_horaria from public.organizaciones o where o.id = v_alumno.organizacion_id),
    'abierto', exists (select 1 from public.horarios_reserva h where h.organizacion_id = v_alumno.organizacion_id),
    'entrenadores', coalesce((
      select jsonb_agg(jsonb_build_object('id', p.id, 'nombre', nullif(trim(p.nombres || ' ' || p.apellidos), '')) order by p.nombres)
        from public.perfiles p
       where p.id in (select distinct h.entrenador_id from public.horarios_reserva h
                       where h.organizacion_id = v_alumno.organizacion_id)), '[]'::jsonb),
    'turnos', coalesce((
      select jsonb_agg(jsonb_build_object('entrenador_id', t.entrenador_id, 'inicia_en', t.inicia_en, 'termina_en', t.termina_en)
                       order by t.inicia_en)
        from public.turnos_libres(v_alumno.id) t), '[]'::jsonb),
    'reservas', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', c.id, 'inicia_en', c.inicia_en, 'termina_en', c.termina_en,
               'entrenador', nullif(trim(p.nombres || ' ' || p.apellidos), ''),
               'mia', c.reservada_por_alumno,
               'cancelable', c.reservada_por_alumno and c.inicia_en >= now() + interval '3 hours')
             order by c.inicia_en)
        from public.citas c join public.perfiles p on p.id = c.entrenador_id
       where c.alumno_id = v_alumno.id and c.estado in ('programada', 'confirmada') and c.inicia_en > now()), '[]'::jsonb),
    'maximo', 3
  );
end;
$$;
revoke execute on function public.mis_turnos(uuid) from public, anon;
grant execute on function public.mis_turnos(uuid) to authenticated;

-- ------------------------------------------------------------
-- Reservar un turno libre.
-- ------------------------------------------------------------
create or replace function public.reservar_turno(p_alumno_id uuid, p_entrenador_id uuid, p_inicia_en timestamptz)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_alumno  public.alumnos;
  v_termina timestamptz;
  v_zona    text;
  v_google  boolean;
  v_id      uuid;
  v_chat    bigint;
begin
  v_alumno := public.alumno_de_mi_cuenta(p_alumno_id);
  -- Una reserva a la vez por alumno: así el límite no se pasa con dos clics seguidos.
  perform 1 from public.alumnos a where a.id = v_alumno.id for update;

  if (select count(*) from public.citas c
       where c.alumno_id = v_alumno.id and c.reservada_por_alumno
         and c.estado in ('programada', 'confirmada') and c.inicia_en > now()) >= 3 then
    raise exception 'Ya tienes 3 reservas por venir. Cancela una o espera a entrenar.' using errcode = 'P0001';
  end if;

  select t.termina_en into v_termina
    from public.turnos_libres(v_alumno.id) t
   where t.entrenador_id = p_entrenador_id and t.inicia_en = p_inicia_en;
  if v_termina is null then
    raise exception 'Esa hora ya no está libre. Elige otra.' using errcode = 'P0001';
  end if;

  v_google := exists (select 1 from public.conexiones_google g where g.usuario_id = p_entrenador_id);
  begin
    insert into public.citas (organizacion_id, entrenador_id, alumno_id, tipo, inicia_en, termina_en,
                              notas, reservada_por_alumno, google_pendiente, google_avisar)
    values (v_alumno.organizacion_id, p_entrenador_id, v_alumno.id, 'entrenamiento', p_inicia_en, v_termina,
            'Reservada por el alumno desde su app.', true, v_google, v_google)
    returning id into v_id;
  exception when exclusion_violation then
    raise exception 'Esa hora ya no está libre. Elige otra.' using errcode = 'P0001';
  end;

  -- Aviso al entrenador (si no hay token del bot, enviar_telegram no hace nada).
  select t.chat_id into v_chat from public.conexiones_telegram t
   where t.usuario_id = p_entrenador_id and t.chat_id is not null;
  if v_chat is not null then
    select o.zona_horaria into v_zona from public.organizaciones o where o.id = v_alumno.organizacion_id;
    perform public.enviar_telegram(v_chat,
      '📅 <b>Nueva reserva</b>' || chr(10)
      || public.html_telegram(v_alumno.nombres || ' ' || v_alumno.apellidos) || ' reservó el '
      || to_char(p_inicia_en at time zone v_zona, 'DD/MM') || ' a las ' || public.hora_telegram(p_inicia_en, v_zona) || '.');
  end if;

  return v_id;
end;
$$;
revoke execute on function public.reservar_turno(uuid, uuid, timestamptz) from public, anon;
grant execute on function public.reservar_turno(uuid, uuid, timestamptz) to authenticated;

-- ------------------------------------------------------------
-- Cancelar una reserva propia, hasta 3 horas antes.
-- ------------------------------------------------------------
create or replace function public.cancelar_mi_reserva(p_cita_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_cita   public.citas;
  v_alumno public.alumnos;
  v_zona   text;
  v_chat   bigint;
begin
  select c.* into v_cita from public.citas c
    join public.alumnos a on a.id = c.alumno_id
   where c.id = p_cita_id and a.usuario_id = (select auth.uid()) and c.reservada_por_alumno
   for update of c;
  if v_cita.id is null then
    raise exception 'Reserva no encontrada.' using errcode = 'P0002';
  end if;
  v_alumno := public.alumno_de_mi_cuenta(v_cita.alumno_id);

  if v_cita.estado not in ('programada', 'confirmada') then
    raise exception 'Esta reserva ya no está activa.' using errcode = 'P0001';
  end if;
  if v_cita.inicia_en < now() + interval '3 hours' then
    raise exception 'Ya faltan menos de 3 horas. Escríbele a tu entrenador para cancelarla.' using errcode = 'P0001';
  end if;

  update public.citas
     set estado = 'cancelada',
         google_pendiente = google_evento_id is not null,
         google_avisar = google_evento_id is not null
   where id = v_cita.id;

  select t.chat_id into v_chat from public.conexiones_telegram t
   where t.usuario_id = v_cita.entrenador_id and t.chat_id is not null;
  if v_chat is not null then
    select o.zona_horaria into v_zona from public.organizaciones o where o.id = v_alumno.organizacion_id;
    perform public.enviar_telegram(v_chat,
      '❌ <b>Reserva cancelada</b>' || chr(10)
      || public.html_telegram(v_alumno.nombres || ' ' || v_alumno.apellidos) || ' canceló el '
      || to_char(v_cita.inicia_en at time zone v_zona, 'DD/MM') || ' a las ' || public.hora_telegram(v_cita.inicia_en, v_zona) || '.');
  end if;
end;
$$;
revoke execute on function public.cancelar_mi_reserva(uuid) from public, anon;
grant execute on function public.cancelar_mi_reserva(uuid) to authenticated;
