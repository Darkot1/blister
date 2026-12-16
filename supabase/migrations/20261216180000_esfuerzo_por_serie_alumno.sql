-- ============================================================
-- Esfuerzo por serie en el registro del alumno
--
-- Para sugerir la carga de la próxima vez (progresión automática), el alumno marca en cada serie
-- cuántas repeticiones más podía hacer. Se guarda como sesion_series.rpe (10 - las que le
-- sobraban), la misma columna que ya llena el entrenador al registrar desde el panel.
-- mi_entreno() y guardar_mi_entreno() quedan igual que en 20261216150000, salvo las líneas
-- marcadas "Nuevo".
-- ============================================================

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
              'repeticiones', ss.repeticiones, 'completada', ss.completada,  -- Nuevo: 'rpe' en cada serie
              'rpe', ss.rpe) order by ss.numero_serie), '[]'::jsonb)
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
 * Guarda las series del entreno: [{id, peso, repeticiones, completada, rpe}]. rpe es el esfuerzo de
 * la serie (1 a 10; 10 = al fallo) y es opcional. Con p_terminar, lo cierra.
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
                    as x(id uuid, peso numeric, repeticiones integer, completada boolean, rpe numeric)
              where x.id is null or x.peso < 0 or x.peso > 2000 or x.repeticiones < 0 or x.repeticiones > 1000
                 or x.rpe < 1 or x.rpe > 10) then
    raise exception 'Revisa los pesos, las repeticiones y el esfuerzo.' using errcode = '22023';
  end if;
  if p_rpe is not null and (p_rpe < 0 or p_rpe > 10) then
    raise exception 'El esfuerzo va de 0 a 10.' using errcode = '22023';
  end if;
  if char_length(v_comentario) > 1000 then
    raise exception 'El comentario es muy largo.' using errcode = '22023';
  end if;

  update public.sesion_series ss
     set peso = x.peso, repeticiones = x.repeticiones, completada = coalesce(x.completada, false),
         rpe = x.rpe  -- Nuevo
    from jsonb_to_recordset(coalesce(p_series, '[]'::jsonb)) as x(id uuid, peso numeric, repeticiones integer, completada boolean, rpe numeric),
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
