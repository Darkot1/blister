-- ============================================================
-- Cuotas: quién pagó y quién debe
--   El entrenador anota cada cuota de un alumno (concepto, monto, vencimiento) y marca
--   cuándo se pagó. Al registrar un pago puede dejar creada la del mes siguiente.
--   Recordatorio por Telegram: a quienes entrenan en el espacio (propietario, admin y
--   entrenadores con el chat vinculado en Ajustes → Telegram) les llega, una vez por cuota,
--   un aviso cuando faltan 3 días o menos y otro el día que vence. Solo de 9 a. m. a 9 p. m.
--   (hora del espacio). Usa el mismo envío que los demás avisos: sin token en Vault no envía nada.
--   El alumno con la app ve sus cuotas pendientes con mis_cuotas().
-- ============================================================

create table public.cuotas (
  id              uuid primary key default gen_random_uuid(),
  organizacion_id uuid not null references public.organizaciones(id) on delete cascade,
  alumno_id       uuid not null,
  concepto        text not null check (length(btrim(concepto)) between 1 and 80),
  monto           numeric(12, 2) not null check (monto > 0 and monto < 1000000000),
  moneda          text not null default 'COP' check (moneda ~ '^[A-Z]{3}$'),
  vence_el        date not null,
  pagada_en       timestamptz,
  metodo          text check (metodo in ('efectivo', 'transferencia', 'tarjeta', 'otro')),
  notas           text check (notas is null or length(notas) <= 300),
  creado_por      uuid references public.perfiles(id) on delete set null,
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now(),
  foreign key (alumno_id, organizacion_id) references public.alumnos(id, organizacion_id) on delete cascade,
  check (metodo is null or pagada_en is not null)
);
create index cuotas_alumno_idx on public.cuotas (alumno_id, vence_el desc);
create index cuotas_pendientes_idx on public.cuotas (organizacion_id, vence_el) where pagada_en is null;

comment on table public.cuotas is 'Cuotas de cada alumno: monto, vencimiento y pago.';

create trigger trg_cuotas_actualizado_en before update on public.cuotas
  for each row execute function public.actualizar_marca_tiempo();
create trigger trg_cuotas_auditoria after insert or update or delete on public.cuotas
  for each row execute function public.auditar_cambio();

-- Una cuota no cambia de alumno ni de espacio (tampoco con un PATCH directo).
create or replace function public.cuota_sin_cambio_de_alumno()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if new.alumno_id is distinct from old.alumno_id or new.organizacion_id is distinct from old.organizacion_id then
    raise exception 'Una cuota no puede pasar a otro alumno.' using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke execute on function public.cuota_sin_cambio_de_alumno() from authenticated, anon, public;
create trigger cuota_sin_cambio_de_alumno before update on public.cuotas
  for each row execute function public.cuota_sin_cambio_de_alumno();

alter table public.cuotas enable row level security;

-- Todo el equipo del espacio las ve y las anota; borrar es de propietario o admin.
create policy cuotas_ver on public.cuotas for select to authenticated
  using (public.es_miembro_org(organizacion_id));
create policy cuotas_crear on public.cuotas for insert to authenticated
  with check (public.es_miembro_org(organizacion_id) and public.acceso_alumno(alumno_id));
create policy cuotas_editar on public.cuotas for update to authenticated
  using (public.es_miembro_org(organizacion_id))
  with check (public.es_miembro_org(organizacion_id));
create policy cuotas_eliminar on public.cuotas for delete to authenticated
  using (public.tiene_rol_org(organizacion_id, array['propietario', 'admin']));

revoke all on public.cuotas from anon;
revoke truncate, references, trigger on public.cuotas from authenticated;

-- Avisos ya enviados: uno por cuota y tipo. Interna: RLS sin políticas y sin permisos para la API.
create table public.avisos_telegram_cuotas (
  cuota_id   uuid not null references public.cuotas(id) on delete cascade,
  tipo       text not null check (tipo in ('antes', 'hoy')),
  enviado_en timestamptz not null default now(),
  primary key (cuota_id, tipo)
);
alter table public.avisos_telegram_cuotas enable row level security;
revoke all on public.avisos_telegram_cuotas from authenticated, anon;

/** "$120.000 COP" (sin decimales si es entera). */
create or replace function public.monto_telegram(p_monto numeric, p_moneda text)
returns text language sql immutable set search_path = ''
as $$
  select '$' || replace(replace(replace(
           to_char(p_monto, case when p_monto = trunc(p_monto) then 'FM999,999,999,990' else 'FM999,999,999,990.00' end),
           ',', '#'), '.', ','), '#', '.')
       || ' ' || p_moneda;
$$;

/**
 * Registra el pago de una cuota y, si se pide, deja creada la siguiente (mismo concepto y monto,
 * un mes después). Todo o nada: devuelve el id de la nueva cuota, o null.
 */
create or replace function public.registrar_pago_cuota(p_cuota_id uuid, p_metodo text default null, p_siguiente boolean default false)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_cuota public.cuotas;
  v_nueva uuid;
begin
  select * into v_cuota from public.cuotas where id = p_cuota_id for update;
  if (select auth.uid()) is null or v_cuota.id is null or not public.es_miembro_org(v_cuota.organizacion_id) then
    raise exception 'Cuota no encontrada.' using errcode = 'P0002';
  end if;
  if v_cuota.pagada_en is not null then
    raise exception 'Esta cuota ya está pagada.' using errcode = 'P0001';
  end if;
  if p_metodo is not null and p_metodo not in ('efectivo', 'transferencia', 'tarjeta', 'otro') then
    raise exception 'Método de pago no válido.' using errcode = '22023';
  end if;

  update public.cuotas set pagada_en = now(), metodo = p_metodo where id = p_cuota_id;

  if p_siguiente then
    insert into public.cuotas (organizacion_id, alumno_id, concepto, monto, moneda, vence_el, creado_por)
    values (v_cuota.organizacion_id, v_cuota.alumno_id, v_cuota.concepto, v_cuota.monto, v_cuota.moneda,
            (v_cuota.vence_el + interval '1 month')::date, (select auth.uid()))
    returning id into v_nueva;
  end if;
  return v_nueva;
end;
$$;
revoke execute on function public.registrar_pago_cuota(uuid, text, boolean) from anon, public;
grant execute on function public.registrar_pago_cuota(uuid, text, boolean) to authenticated;

/** Para la app del alumno: sus cuotas sin pagar (de sus espacios activos), la más próxima primero. */
create or replace function public.mis_cuotas()
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then
    raise exception 'No autorizado.' using errcode = '42501';
  end if;
  return (
    select coalesce(jsonb_agg(jsonb_build_object(
             'id', c.id, 'espacio', o.nombre, 'concepto', c.concepto, 'monto', c.monto,
             'moneda', c.moneda, 'vence_el', c.vence_el,
             'vencida', c.vence_el < (now() at time zone o.zona_horaria)::date)
             order by c.vence_el, c.id), '[]'::jsonb)
      from public.cuotas c
      join public.alumnos a on a.id = c.alumno_id
      join public.organizaciones o on o.id = c.organizacion_id
     where a.usuario_id = v_uid and a.estado <> 'archivado' and o.estado = 'activo' and c.pagada_en is null
  );
end;
$$;
revoke execute on function public.mis_cuotas() from anon, public;
grant execute on function public.mis_cuotas() to authenticated;

/**
 * Recordatorios de cuotas por Telegram (pg_cron, cada hora). Por espacio y dentro de su horario:
 * reúne las cuotas sin pagar que vencen hoy o en los próximos 3 días y aún no avisadas, manda
 * un solo mensaje a cada entrenador con Telegram y deja anotado el aviso para no repetirlo.
 */
create or replace function public.avisar_cuotas_telegram()
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  v_org     record;
  v_hoy     date;
  v_lineas  text;
  v_hoy_txt text;
  v_pronto  text;
  v_chat    bigint;
  v_enviados integer := 0;
  v_ids     uuid[];
  v_cuota   record;
  v_largo   integer;
  v_mas     boolean;
begin
  for v_org in
    select o.id, o.zona_horaria from public.organizaciones o
     where o.estado = 'activo'
       and extract(hour from now() at time zone o.zona_horaria) between 9 and 20
       and exists (select 1 from public.cuotas c where c.organizacion_id = o.id and c.pagada_en is null)
  loop
    v_hoy := (now() at time zone v_org.zona_horaria)::date;

    -- Se arma línea a línea y se corta antes del límite de Telegram: solo se anotan como avisadas
    -- las que entraron en el mensaje; las demás salen en el aviso de la hora siguiente.
    v_hoy_txt := null;
    v_pronto := null;
    v_ids := '{}';
    v_largo := 0;
    v_mas := false;
    for v_cuota in
      select c.id, c.vence_el,
             '• ' || public.html_telegram(a.nombres || ' ' || a.apellidos) || ' · '
               || public.html_telegram(c.concepto) || ' · ' || public.monto_telegram(c.monto, c.moneda)
               || case when c.vence_el = v_hoy then '' else ' (' || to_char(c.vence_el, 'DD/MM') || ')' end as linea
        from public.cuotas c join public.alumnos a on a.id = c.alumno_id
       where c.organizacion_id = v_org.id and c.pagada_en is null and a.estado <> 'archivado'
         and c.vence_el between v_hoy and v_hoy + 3
         and not exists (select 1 from public.avisos_telegram_cuotas v
                          where v.cuota_id = c.id and v.tipo = case when c.vence_el = v_hoy then 'hoy' else 'antes' end)
       order by c.vence_el, a.apellidos, a.nombres, c.id
    loop
      if cardinality(v_ids) > 0 and v_largo + length(v_cuota.linea) > 3300 then
        v_mas := true;
        exit;
      end if;
      if v_cuota.vence_el = v_hoy then
        v_hoy_txt := concat_ws(chr(10), v_hoy_txt, v_cuota.linea);
      else
        v_pronto := concat_ws(chr(10), v_pronto, v_cuota.linea);
      end if;
      v_largo := v_largo + length(v_cuota.linea) + 1;
      v_ids := v_ids || v_cuota.id;
    end loop;

    continue when v_hoy_txt is null and v_pronto is null;

    v_lineas := '💸 <b>Cuotas por cobrar</b>'
      || coalesce(chr(10) || chr(10) || '<b>Vencen hoy</b>' || chr(10) || v_hoy_txt, '')
      || coalesce(chr(10) || chr(10) || '<b>Vencen pronto</b>' || chr(10) || v_pronto, '')
      || case when v_mas then chr(10) || chr(10) || 'Hay más: te llegan en el próximo aviso.' else '' end
      || chr(10) || chr(10) || 'Cuando te paguen, márcalas como pagadas en la ficha de cada alumno.';

    for v_chat in
      select t.chat_id from public.miembros_organizacion m
        join public.conexiones_telegram t on t.usuario_id = m.usuario_id
       where m.organizacion_id = v_org.id and m.estado = 'activo'
         and m.rol in ('propietario', 'admin', 'entrenador') and t.chat_id is not null
    loop
      perform public.enviar_telegram(v_chat, v_lineas);
      v_enviados := v_enviados + 1;
    end loop;

    -- Se anotan aunque nadie tenga Telegram: así no llega de golpe un aviso viejo al vincularlo.
    insert into public.avisos_telegram_cuotas (cuota_id, tipo)
    select c.id, case when c.vence_el = v_hoy then 'hoy' else 'antes' end
      from public.cuotas c where c.id = any(v_ids)
    on conflict do nothing;
  end loop;
  return v_enviados;
end;
$$;
revoke execute on function public.avisar_cuotas_telegram() from authenticated, anon, public;
revoke execute on function public.monto_telegram(numeric, text) from anon, public;

-- Idempotente: con el mismo nombre, cron.schedule reemplaza el job.
select cron.schedule('cuotas-telegram', '7 * * * *', 'select public.avisar_cuotas_telegram()');
