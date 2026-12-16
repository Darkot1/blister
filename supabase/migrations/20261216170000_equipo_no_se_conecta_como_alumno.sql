-- ============================================================
-- El equipo no se conecta como alumno
--
-- Si el entrenador abría el enlace de acceso con su propia sesión y pulsaba "Conectar mi cuenta",
-- quedaba conectado él como alumno: el enlace se gastaba y la ficha del alumno mostraba
-- "Desconectar". Ahora vincular_alumno() lo rechaza con un mensaje que lo explica.
-- Igual que en 20261215230000, salvo el bloque marcado "Nuevo".
-- ============================================================

/**
 * El alumno, con su sesión abierta, usa el enlace. Devuelve el nombre del espacio.
 * Errores: P0002 enlace inválido, vencido o ya usado; 23505 esta cuenta ya es otro alumno del espacio;
 * P0001 la cuenta es del equipo de ese espacio (el entrenador abrió el enlace con su propia sesión).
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
  -- Nuevo: el enlace es para el alumno. Si lo abre alguien del equipo con su sesión, no se conecta
  -- (antes quedaba el entrenador conectado como su propio alumno y el enlace ya no servía).
  if exists (select 1 from public.miembros_organizacion m
              where m.usuario_id = v_uid and m.organizacion_id = v_alumno.organizacion_id) then
    raise exception 'Este enlace es para tu alumno y lo abriste con tu cuenta de entrenador. Mándaselo para que lo abra en su celular.'
      using errcode = 'P0001';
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
