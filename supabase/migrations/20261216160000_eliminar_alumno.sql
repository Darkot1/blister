-- ============================================================
-- Eliminar un alumno archivado en una sola transacción
--   * Bloquea la fila del alumno (FOR UPDATE): mientras dura, nadie puede crearle una sesión ni una cita,
--     porque la llave foránea de esas tablas necesita la misma fila.
--   * Revisa rol (propietario o admin), que esté archivado y que no tenga sesiones ni citas.
--   * Borra sus planes y al alumno juntos: si algo falla, no se borra nada.
--   * Con p_solo_comprobar hace las mismas revisiones sin borrar, para que la app borre antes las fotos
--     del almacenamiento y, si eso falla, el alumno siga intacto.
-- Devuelve {organizacion_id, rutas}: las rutas de sus fotos de progreso en la base.
-- ============================================================

create or replace function public.eliminar_alumno(p_alumno_id uuid, p_solo_comprobar boolean default false)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_alumno   public.alumnos;
  v_sesiones integer;
  v_citas    integer;
  v_historial text[] := '{}';
  v_rutas    text[];
begin
  select * into v_alumno from public.alumnos where id = p_alumno_id for update;
  if not found or not public.es_miembro_org(v_alumno.organizacion_id) then
    raise exception 'No se encontró el alumno.' using errcode = 'P0002';
  end if;
  if not public.tiene_rol_org(v_alumno.organizacion_id, array['propietario', 'admin']) then
    raise exception 'Solo el propietario o un administrador puede eliminar alumnos.' using errcode = '42501';
  end if;
  if v_alumno.estado <> 'archivado' then
    raise exception 'Archívalo primero: solo se eliminan alumnos archivados.' using errcode = 'P0001';
  end if;

  select count(*) into v_sesiones from public.sesiones where alumno_id = p_alumno_id;
  select count(*) into v_citas from public.citas where alumno_id = p_alumno_id;
  if v_sesiones > 0 then
    v_historial := v_historial || (v_sesiones || case when v_sesiones = 1 then ' sesión registrada' else ' sesiones registradas' end);
  end if;
  if v_citas > 0 then
    v_historial := v_historial || (v_citas || case when v_citas = 1 then ' cita' else ' citas' end);
  end if;
  if cardinality(v_historial) > 0 then
    raise exception 'No se puede eliminar a %: tiene %. Déjalo archivado para conservar ese historial.',
      v_alumno.nombres, array_to_string(v_historial, ' y ') using errcode = 'P0001';
  end if;

  select coalesce(array_agg(f.ruta_storage order by f.creado_en), '{}') into v_rutas
    from public.fotos_progreso f where f.alumno_id = p_alumno_id;

  if not p_solo_comprobar then
    -- Sus planes son solo suyos (on delete restrict); lo demás se va en cascada con el alumno.
    delete from public.planes where alumno_id = p_alumno_id;
    delete from public.alumnos where id = p_alumno_id;
  end if;

  return jsonb_build_object('organizacion_id', v_alumno.organizacion_id, 'rutas', to_jsonb(v_rutas));
end;
$$;

revoke execute on function public.eliminar_alumno(uuid, boolean) from public, anon;
grant execute on function public.eliminar_alumno(uuid, boolean) to authenticated;
