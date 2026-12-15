-- ============================================================
-- Ficha de ingreso del alumno
--
-- El entrenador genera un enlace de un solo uso (/ingreso/<token>) y se lo manda al alumno.
-- El alumno (o su acudiente si es menor) responde un cuestionario corto de salud y acepta,
-- por separado:
--   * datos_salud       autorización para tratar sus datos de salud (Ley 1581/2012, art. 6)
--   * riesgos_ejercicio declaración de que conoce los riesgos y avisará de cambios
--   * fotos_progreso    (opcional) autorización para guardar fotos de progreso
--
-- Las aceptaciones y las respuestas quedan como constancia: solo se insertan, nunca se
-- editan ni se borran desde la API. Cada una guarda la versión del texto aceptado.
--
-- El visitante no tiene sesión: entra solo por ver_ingreso_web / completar_ingreso_web, que
-- exigen el secreto del servidor (Vault `formulario_secreto`, el mismo del formulario público).
-- El token viaja una sola vez al entrenador; en la base solo queda su sha256.
-- ============================================================

-- ---------- Enlaces de ingreso ----------
create table public.ingresos_alumno (
  id              uuid primary key default gen_random_uuid(),
  organizacion_id uuid not null references public.organizaciones(id) on delete cascade,
  alumno_id       uuid not null,
  token_hash      text not null unique,
  estado          text not null default 'pendiente'
                    check (estado in ('pendiente', 'completado', 'anulado')),
  creado_por      uuid references public.perfiles(id) on delete set null,
  creado_en       timestamptz not null default now(),
  vence_en        timestamptz not null default now() + interval '7 days',
  completado_en   timestamptz,
  foreign key (alumno_id, organizacion_id) references public.alumnos(id, organizacion_id) on delete cascade,
  check ((estado = 'completado') = (completado_en is not null))
);
create index ingresos_alumno_alumno_idx on public.ingresos_alumno (alumno_id, creado_en desc);
-- Un solo enlace pendiente por alumno.
create unique index ingresos_alumno_un_pendiente on public.ingresos_alumno (alumno_id) where estado = 'pendiente';

-- ---------- Constancias de aceptación ----------
create table public.aceptaciones_alumno (
  id                   uuid primary key default gen_random_uuid(),
  organizacion_id      uuid not null references public.organizaciones(id) on delete cascade,
  alumno_id            uuid not null,
  ingreso_id           uuid references public.ingresos_alumno(id) on delete set null,
  tipo                 text not null check (tipo in ('datos_salud', 'riesgos_ejercicio', 'fotos_progreso')),
  aceptado             boolean not null,
  version_texto        text not null check (length(version_texto) between 1 and 60),
  medio                text not null default 'enlace_ingreso' check (medio in ('enlace_ingreso')),
  otorgada_por         text not null check (otorgada_por in ('alumno', 'acudiente')),
  acudiente_nombre     text check (acudiente_nombre is null or length(acudiente_nombre) between 3 and 120),
  acudiente_parentesco text check (acudiente_parentesco is null or length(acudiente_parentesco) between 2 and 40),
  origen               text,  -- HMAC de la IP con el secreto del servidor (no la IP)
  creado_en            timestamptz not null default now(),
  foreign key (alumno_id, organizacion_id) references public.alumnos(id, organizacion_id) on delete cascade,
  check ((otorgada_por = 'acudiente') = (acudiente_nombre is not null and acudiente_parentesco is not null))
);
create index aceptaciones_alumno_alumno_idx on public.aceptaciones_alumno (alumno_id, tipo, creado_en desc);

-- ---------- Cuestionario de salud ----------
create table public.cuestionarios_salud (
  id                uuid primary key default gen_random_uuid(),
  organizacion_id   uuid not null references public.organizaciones(id) on delete cascade,
  alumno_id         uuid not null,
  ingreso_id        uuid references public.ingresos_alumno(id) on delete set null,
  version           text not null check (length(version) between 1 and 60),
  respuestas        jsonb not null check (jsonb_typeof(respuestas) = 'object'),
  detalle           text check (detalle is null or length(detalle) <= 1000),
  requiere_revision boolean not null,
  creado_en         timestamptz not null default now(),
  foreign key (alumno_id, organizacion_id) references public.alumnos(id, organizacion_id) on delete cascade
);
create index cuestionarios_salud_alumno_idx on public.cuestionarios_salud (alumno_id, creado_en desc);

-- ---------- Seguridad ----------
alter table public.ingresos_alumno enable row level security;
alter table public.aceptaciones_alumno enable row level security;
alter table public.cuestionarios_salud enable row level security;

-- El equipo del espacio solo las lee. Se escriben por las funciones de abajo.
create policy ingresos_lectura on public.ingresos_alumno for select to authenticated
  using (public.acceso_alumno(alumno_id));
create policy aceptaciones_lectura on public.aceptaciones_alumno for select to authenticated
  using (public.acceso_alumno(alumno_id));
create policy cuestionarios_lectura on public.cuestionarios_salud for select to authenticated
  using (public.acceso_alumno(alumno_id));

revoke all on public.ingresos_alumno, public.aceptaciones_alumno, public.cuestionarios_salud from anon;
revoke insert, update, delete, truncate, references, trigger
  on public.ingresos_alumno, public.aceptaciones_alumno, public.cuestionarios_salud from authenticated;

do $$
declare t text;
begin
  foreach t in array array['ingresos_alumno', 'aceptaciones_alumno', 'cuestionarios_salud'] loop
    execute format(
      'create trigger trg_%1$s_auditoria after insert or update or delete on public.%1$I
       for each row execute function public.auditar_cambio()', t);
  end loop;
end $$;

-- ============================================================
-- Funciones
-- ============================================================

/**
 * El entrenador genera el enlace. Anula el pendiente anterior y devuelve el token UNA vez
 * (en la base queda solo su sha256).
 */
create or replace function public.crear_enlace_ingreso(p_alumno_id uuid)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  v_org   uuid;
  v_token text := encode(extensions.gen_random_bytes(24), 'hex');
begin
  if (select auth.uid()) is null or not public.acceso_alumno(p_alumno_id) then
    raise exception 'No autorizado.' using errcode = '42501';
  end if;
  select a.organizacion_id into v_org from public.alumnos a
   where a.id = p_alumno_id and a.estado <> 'archivado';
  if v_org is null then
    raise exception 'Este alumno no está activo.' using errcode = 'P0002';
  end if;

  update public.ingresos_alumno set estado = 'anulado'
   where alumno_id = p_alumno_id and estado = 'pendiente';

  insert into public.ingresos_alumno (organizacion_id, alumno_id, token_hash, creado_por)
  values (v_org, p_alumno_id, encode(extensions.digest(v_token, 'sha256'), 'hex'), (select auth.uid()));

  return v_token;
end;
$$;

revoke execute on function public.crear_enlace_ingreso(uuid) from public, anon;
grant execute on function public.crear_enlace_ingreso(uuid) to authenticated;

/** Busca el enlace por token (interna). */
create or replace function public.ingreso_por_token(p_token text)
returns public.ingresos_alumno
language sql stable security definer set search_path = ''
as $$
  select i.* from public.ingresos_alumno i
   where p_token ~ '^[0-9a-f]{48}$'
     and i.token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex');
$$;
revoke execute on function public.ingreso_por_token(text) from public, anon, authenticated;

/**
 * Lo que ve el alumno al abrir el enlace: solo su nombre, el del espacio y si falta la fecha
 * de nacimiento. Devuelve null si el enlace no existe.
 */
create or replace function public.ver_ingreso_web(p_secreto text, p_token text)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_esperado text := public.secreto_vault('formulario_secreto');
  v_ingreso  public.ingresos_alumno;
  v_alumno   public.alumnos;
  v_org      public.organizaciones;
begin
  if v_esperado is null or p_secreto is distinct from v_esperado then
    raise exception 'No autorizado.' using errcode = '42501';
  end if;

  v_ingreso := public.ingreso_por_token(p_token);
  if v_ingreso.id is null then return null; end if;

  select * into v_alumno from public.alumnos where id = v_ingreso.alumno_id;
  select * into v_org from public.organizaciones where id = v_ingreso.organizacion_id;

  return jsonb_build_object(
    'estado', case
                when v_ingreso.estado = 'pendiente' and (v_ingreso.vence_en < now()
                     or v_org.estado <> 'activo' or v_alumno.estado = 'archivado') then 'vencido'
                else v_ingreso.estado
              end,
    'nombre', v_alumno.nombres,
    'espacio', v_org.nombre,
    'pide_fecha_nacimiento', v_alumno.fecha_nacimiento is null,
    'menor_de_edad', v_alumno.fecha_nacimiento is not null
                     and v_alumno.fecha_nacimiento > (now() at time zone v_org.zona_horaria)::date - interval '18 years'
  );
end;
$$;

revoke execute on function public.ver_ingreso_web(text, text) from public;
grant execute on function public.ver_ingreso_web(text, text) to anon, authenticated;

/**
 * El alumno envía la ficha. Exige las dos autorizaciones obligatorias; si es menor de edad,
 * los datos del acudiente que acepta por él. Deja constancia y cierra el enlace.
 */
create or replace function public.completar_ingreso_web(
  p_secreto text, p_origen text, p_token text,
  p_version_cuestionario text, p_respuestas jsonb, p_detalle text,
  p_version_textos text, p_acepta_datos_salud boolean, p_acepta_riesgos boolean, p_acepta_fotos boolean,
  p_fecha_nacimiento date, p_acudiente_nombre text, p_acudiente_parentesco text
)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_esperado   text := public.secreto_vault('formulario_secreto');
  v_ingreso    public.ingresos_alumno;
  v_alumno     public.alumnos;
  v_org        public.organizaciones;
  v_nacimiento date;
  v_hoy        date;
  v_menor      boolean;
  v_quien      text;
  v_acudiente  text := nullif(btrim(coalesce(p_acudiente_nombre, '')), '');
  v_parentesco text := nullif(btrim(coalesce(p_acudiente_parentesco, '')), '');
  v_detalle    text := nullif(btrim(coalesce(p_detalle, '')), '');
begin
  if v_esperado is null or p_secreto is distinct from v_esperado then
    raise exception 'No autorizado.' using errcode = '42501';
  end if;

  v_ingreso := public.ingreso_por_token(p_token);
  if v_ingreso.id is null then
    raise exception 'Este enlace no existe. Pide uno nuevo a tu entrenador.' using errcode = 'P0002';
  end if;
  -- Bloquea el enlace para que dos envíos a la vez no dejen dos constancias.
  perform 1 from public.ingresos_alumno where id = v_ingreso.id for update;
  select * into v_ingreso from public.ingresos_alumno where id = v_ingreso.id;
  select * into v_alumno from public.alumnos where id = v_ingreso.alumno_id;
  select * into v_org from public.organizaciones where id = v_ingreso.organizacion_id;

  if v_ingreso.estado = 'completado' then
    raise exception 'Esta ficha ya fue enviada.' using errcode = '54000';
  end if;
  if v_ingreso.estado <> 'pendiente' or v_ingreso.vence_en < now()
     or v_org.estado <> 'activo' or v_alumno.estado = 'archivado' then
    raise exception 'Este enlace ya no sirve. Pide uno nuevo a tu entrenador.' using errcode = 'P0002';
  end if;

  -- Cuestionario: un objeto de 1 a 20 respuestas sí/no con claves cortas.
  if p_respuestas is null or jsonb_typeof(p_respuestas) <> 'object'
     or (select count(*) from jsonb_object_keys(p_respuestas)) not between 1 and 20
     or exists (select 1 from jsonb_each(p_respuestas) r
                 where jsonb_typeof(r.value) <> 'boolean' or r.key !~ '^[a-z_]{1,40}$') then
    raise exception 'Responde todas las preguntas.' using errcode = '22023';
  end if;
  if v_detalle is not null and length(v_detalle) > 1000 then
    raise exception 'El detalle es muy largo (máximo 1000 caracteres).' using errcode = '22023';
  end if;
  if coalesce(length(p_version_cuestionario), 0) not between 1 and 60
     or coalesce(length(p_version_textos), 0) not between 1 and 60 then
    raise exception 'Falta la versión del formulario.' using errcode = '22023';
  end if;

  if p_acepta_datos_salud is not true or p_acepta_riesgos is not true then
    raise exception 'Para continuar necesitamos las dos autorizaciones obligatorias.' using errcode = '22023';
  end if;

  -- Edad: la de la ficha si existe; si no, la que escribe ahora.
  v_hoy := (now() at time zone v_org.zona_horaria)::date;
  v_nacimiento := coalesce(v_alumno.fecha_nacimiento, p_fecha_nacimiento);
  if v_nacimiento is null or v_nacimiento > v_hoy - interval '5 years' or v_nacimiento < v_hoy - interval '100 years' then
    raise exception 'Revisa la fecha de nacimiento.' using errcode = '22023';
  end if;
  v_menor := v_nacimiento > v_hoy - interval '18 years';

  if v_menor then
    if v_acudiente is null or length(v_acudiente) not between 3 and 120
       or v_parentesco is null or length(v_parentesco) not between 2 and 40 then
      raise exception 'Como es menor de edad, escribe el nombre y el parentesco de quien autoriza.' using errcode = '22023';
    end if;
    v_quien := 'acudiente';
  else
    v_acudiente := null;
    v_parentesco := null;
    v_quien := 'alumno';
  end if;

  if v_alumno.fecha_nacimiento is null then
    update public.alumnos set fecha_nacimiento = v_nacimiento where id = v_alumno.id;
  end if;

  insert into public.cuestionarios_salud (organizacion_id, alumno_id, ingreso_id, version, respuestas, detalle, requiere_revision)
  values (v_ingreso.organizacion_id, v_alumno.id, v_ingreso.id, p_version_cuestionario, p_respuestas, v_detalle,
          v_detalle is not null or exists (select 1 from jsonb_each(p_respuestas) r where r.value = 'true'::jsonb));

  insert into public.aceptaciones_alumno
    (organizacion_id, alumno_id, ingreso_id, tipo, aceptado, version_texto, otorgada_por,
     acudiente_nombre, acudiente_parentesco, origen)
  select v_ingreso.organizacion_id, v_alumno.id, v_ingreso.id, t.tipo, t.aceptado, p_version_textos, v_quien,
         v_acudiente, v_parentesco, nullif(left(coalesce(p_origen, ''), 64), '')
    from (values ('datos_salud', true), ('riesgos_ejercicio', true),
                 ('fotos_progreso', coalesce(p_acepta_fotos, false))) as t(tipo, aceptado);

  update public.ingresos_alumno set estado = 'completado', completado_en = now() where id = v_ingreso.id;
end;
$$;

revoke execute on function public.completar_ingreso_web(text, text, text, text, jsonb, text, text, boolean, boolean, boolean, date, text, text) from public;
grant execute on function public.completar_ingreso_web(text, text, text, text, jsonb, text, text, boolean, boolean, boolean, date, text, text) to anon, authenticated;

-- ============================================================
-- Fotos de progreso: si el alumno dijo que no, no se guardan
-- ============================================================

/** La aceptación más reciente de fotos del alumno es un «no». Sin ficha de ingreso, no hay rechazo. */
create or replace function public.fotos_rechazadas(p_alumno_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce((
    select not a.aceptado from public.aceptaciones_alumno a
     where a.alumno_id = p_alumno_id and a.tipo = 'fotos_progreso'
     order by a.creado_en desc limit 1
  ), false);
$$;
revoke execute on function public.fotos_rechazadas(uuid) from public, anon, authenticated;

/** Freno en la tabla: cubre el bot de Telegram y cualquier inserción directa desde la API. */
create or replace function public.fotos_respetan_autorizacion()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if public.fotos_rechazadas(new.alumno_id) then
    raise exception 'Este alumno no autorizó guardar fotos de progreso.' using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke execute on function public.fotos_respetan_autorizacion() from public, anon, authenticated;

create trigger fotos_respetan_autorizacion before insert on public.fotos_progreso
  for each row execute function public.fotos_respetan_autorizacion();

-- El bot no prepara la subida si el alumno no autorizó fotos (y le explica por qué al entrenador).
-- Igual que en 20261030200000, con una sola comprobación nueva antes de reservar la ruta.
create or replace function public.telegram_preparar_archivo(p_secreto text, p_update jsonb)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  v_mensaje jsonb := p_update -> 'message';
  v_chat    bigint := (v_mensaje -> 'chat' ->> 'id')::bigint;
  v_con     public.conexiones_telegram;
  v_org     uuid;
  v_alumno  public.alumnos;
  v_eleccion record;
  v_texto   text := trim(coalesce(v_mensaje ->> 'caption', ''));
  v_ruta    text;
begin
  if public.secreto_vault('telegram_webhook_secreto') is null or p_secreto is distinct from public.secreto_vault('telegram_webhook_secreto') then
    return '{}'::jsonb;
  end if;
  if v_chat is null or (v_mensaje -> 'chat' ->> 'type') is distinct from 'private' then return '{}'::jsonb; end if;

  select * into v_con from public.conexiones_telegram t where t.chat_id = v_chat;
  if v_con.usuario_id is null then
    perform public.enviar_telegram(v_chat, '🔌 <b>Este chat no está conectado</b>' || chr(10) || chr(10) || 'Conéctalo desde <b>Ajustes → Avisos en Telegram</b> en Blister.');
    return '{}'::jsonb;
  end if;
  select m.organizacion_id into v_org
  from public.miembros_organizacion m join public.organizaciones o on o.id = m.organizacion_id and o.estado = 'activo'
  where m.usuario_id = v_con.usuario_id and m.estado = 'activo' and m.rol in ('propietario', 'admin', 'entrenador')
  order by m.creado_en limit 1;
  if v_org is null then return '{}'::jsonb; end if;

  if v_mensaje ? 'voice' or v_mensaje ? 'audio' then
    return jsonb_build_object('accion', 'voz', 'token', public.secreto_vault('telegram_bot_token'),
      'archivo', coalesce(v_mensaje #>> '{voice,file_id}', v_mensaje #>> '{audio,file_id}'));
  end if;

  if v_mensaje ? 'photo' then
    -- ¿De quién? Del nombre en el texto de la foto o de «📸 Foto» en una ficha.
    if v_texto <> '' then
      select * into v_eleccion from public.elegir_alumno_telegram(v_org, split_part(split_part(v_texto, ':', 1), chr(10), 1));
      v_alumno := v_eleccion.alumno;
      if v_alumno.id is null then
        select * into v_alumno from public.alumnos_mencionados_tg(v_org, v_texto) limit 1;
      end if;
    end if;
    if v_alumno.id is null and v_con.esperando ->> 'tipo' = 'foto' and v_con.esperando_hasta > now() then
      select * into v_alumno from public.alumnos a where a.id = (v_con.esperando ->> 'alumno')::uuid and a.organizacion_id = v_org;
    end if;
    if v_alumno.id is null then
      perform public.enviar_telegram(v_chat, '📸 <b>¿De quién es la foto?</b>' || chr(10) || chr(10)
        || 'Mándala otra vez con el <b>nombre del alumno</b> en el texto de la foto, o toca <b>📸 Foto</b> en su ficha.');
      return '{}'::jsonb;
    end if;

    -- Si en su ficha de ingreso dijo que no a las fotos de progreso, no se guarda ninguna.
    if public.fotos_rechazadas(v_alumno.id) then
      perform public.enviar_telegram(v_chat, '📸 <b>No guardé la foto</b>' || chr(10) || chr(10)
        || public.html_telegram(v_alumno.nombres || ' ' || v_alumno.apellidos)
        || ' no autorizó guardar fotos de progreso en su ficha de ingreso.');
      return '{}'::jsonb;
    end if;

    v_ruta := v_org || '/' || v_alumno.id || '/telegram-' || gen_random_uuid() || '.jpg';
    insert into public.subidas_telegram (ruta, usuario_id, alumno_id, chat_id, nota)
    values (v_ruta, v_con.usuario_id, v_alumno.id, v_chat, nullif(left(v_texto, 500), ''));
    return jsonb_build_object('accion', 'foto', 'token', public.secreto_vault('telegram_bot_token'),
      'archivo', (v_mensaje -> 'photo' -> -1) ->> 'file_id', 'ruta', v_ruta);
  end if;
  return '{}'::jsonb;
end;
$$;
