-- ============================================================
-- Guardar el horario de reservas de una vez
--   * En Ajustes el entrenador pinta sus horas libres en una grilla semanal y las
--     guarda con un solo botón. Esta función cambia todas sus franjas del espacio
--     en una sola transacción: si una franja no es válida, no cambia nada.
--   * Es security invoker: RLS (horarios_reserva_gestionar) sigue decidiendo quién
--     puede abrir horas, y solo toca las franjas de quien llama.
-- ============================================================

create or replace function public.guardar_mi_horario(p_organizacion_id uuid, p_franjas jsonb)
returns void
language plpgsql security invoker set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    raise exception 'No autorizado.' using errcode = '42501';
  end if;
  if p_franjas is null or jsonb_typeof(p_franjas) <> 'array' then
    raise exception 'Horario no válido.' using errcode = '22023';
  end if;
  if jsonb_array_length(p_franjas) > 70 then
    raise exception 'Demasiadas franjas.' using errcode = '22023';
  end if;

  delete from public.horarios_reserva
   where organizacion_id = p_organizacion_id
     and entrenador_id = (select auth.uid());

  insert into public.horarios_reserva (organizacion_id, entrenador_id, dia_semana, desde, hasta, duracion_minutos)
  select p_organizacion_id, (select auth.uid()), f.dia_semana, f.desde, f.hasta, f.duracion_minutos
    from jsonb_to_recordset(p_franjas) as f(dia_semana smallint, desde time, hasta time, duracion_minutos smallint);
end;
$$;

comment on function public.guardar_mi_horario(uuid, jsonb) is
  'Reemplaza en una transacción las franjas de reserva de quien llama en ese espacio (RLS decide si puede).';

revoke execute on function public.guardar_mi_horario(uuid, jsonb) from public, anon;
grant execute on function public.guardar_mi_horario(uuid, jsonb) to authenticated;
