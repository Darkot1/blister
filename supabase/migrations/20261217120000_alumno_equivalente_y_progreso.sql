-- ============================================================
-- App del alumno: cambiar a un ejercicio equivalente y ver su propio progreso
--
-- 1. sesion_ejercicios.cambiado_de: si el alumno cambió el ejercicio del plan por otro
--    equivalente (la máquina estaba ocupada, no tiene el material), aquí queda el original.
--    El entrenador lo ve en la sesión. Columna nueva y nula: no toca filas existentes.
-- 2. ejercicios_equivalentes(): interna. Candidatos del mismo tipo que trabajan lo mismo
--    (comparten un grupo muscular principal y no suman grupos principales nuevos), del
--    catálogo global o del espacio, activos, y sin cargar una zona lesionada del alumno
--    que el original no cargara ya.
-- 3. mi_entreno(): igual que en 20261216180000, más ejercicio_id, cambiado_de y
--    equivalentes por ejercicio (líneas marcadas "Nuevo").
-- 4. cambiar_mi_ejercicio(): el alumno cambia un ejercicio de su entreno en curso por uno
--    de esos equivalentes (o vuelve al original), mientras no haya marcado series de él.
-- 5. mi_progreso(): el historial del alumno con su cuenta (las mismas filas que
--    historial_progreso_alumno, que es para el equipo) y su peso corporal.
-- Nada destructivo: una columna nula, un índice y funciones.
-- ============================================================

alter table public.sesion_ejercicios
  add column if not exists cambiado_de uuid references public.ejercicios(id) on delete set null;
comment on column public.sesion_ejercicios.cambiado_de is
  'Ejercicio del plan que el alumno cambió por este (equivalente). Null si no lo cambió.';

create index if not exists sesion_ejercicios_cambiado_de_idx
  on public.sesion_ejercicios (cambiado_de) where cambiado_de is not null;

/**
 * Equivalentes de un ejercicio para un alumno, el más parecido primero. Interna.
 *   * Mismo tipo (fuerza con fuerza, movilidad con movilidad…), activo y visible en su espacio.
 *   * Comparte al menos un grupo muscular principal, y sus grupos principales están entre los
 *     que el original trabaja (principales o secundarios): no cambia de objetivo.
 *   * No carga un músculo de una lesión o condición activa del alumno que el original no cargara.
 */
create or replace function public.ejercicios_equivalentes(p_ejercicio_id uuid, p_alumno_id uuid, p_limite integer default 4)
returns table (id uuid, nombre text, posicion bigint)
language sql stable security definer set search_path = ''
as $$
  with original as (
    select e.id, e.tipo, a.organizacion_id
      from public.ejercicios e, public.alumnos a
     where e.id = p_ejercicio_id and a.id = p_alumno_id
  ),
  musculos_original as (
    select em.musculo_id, em.rol, m.grupo_muscular_id
      from public.ejercicios_musculos em join public.musculos m on m.id = em.musculo_id
     where em.ejercicio_id = p_ejercicio_id
  ),
  afectados as (
    select m.id
      from public.condiciones_alumno c
      join public.grupos_musculares g on g.region_corporal_id = c.region_corporal_id
      join public.musculos m on m.grupo_muscular_id = g.id
     where c.alumno_id = p_alumno_id and c.estado = 'activo'
    union
    select am.musculo_id
      from public.condiciones_alumno c
      join public.articulaciones_musculos am on am.articulacion_id = c.articulacion_id
     where c.alumno_id = p_alumno_id and c.estado = 'activo'
  ),
  candidatos as (
    select e.id, e.nombre, e.es_global,
           (select count(*) from public.ejercicios_musculos em
             where em.ejercicio_id = e.id and em.rol = 'principal'
               and em.musculo_id in (select mo.musculo_id from musculos_original mo where mo.rol = 'principal')) as mismos_musculos,
           -- Desempate: cuántos músculos comparte en total (un press con un press antes que una apertura).
           (select count(*) from public.ejercicios_musculos em
             where em.ejercicio_id = e.id
               and em.musculo_id in (select mo.musculo_id from musculos_original mo)) as en_comun
      from public.ejercicios e, original o
     where e.id <> o.id
       and e.tipo = o.tipo
       and e.estado = 'activo'
       and (e.es_global or e.organizacion_id = o.organizacion_id)
       -- Comparte un grupo principal…
       and exists (
         select 1 from public.ejercicios_musculos em join public.musculos m on m.id = em.musculo_id
          where em.ejercicio_id = e.id and em.rol = 'principal'
            and m.grupo_muscular_id in (select mo.grupo_muscular_id from musculos_original mo where mo.rol = 'principal'))
       -- …y no trae un grupo principal que el original no trabaja.
       and not exists (
         select 1 from public.ejercicios_musculos em join public.musculos m on m.id = em.musculo_id
          where em.ejercicio_id = e.id and em.rol = 'principal'
            and m.grupo_muscular_id not in (select mo.grupo_muscular_id from musculos_original mo where mo.rol in ('principal', 'secundario')))
       -- No carga una zona lesionada que el original no cargaba.
       and not exists (
         select 1 from public.ejercicios_musculos em
          where em.ejercicio_id = e.id
            and em.musculo_id in (select af.id from afectados af)
            and em.musculo_id not in (select mo.musculo_id from musculos_original mo))
  )
  select c.id, c.nombre, row_number() over (order by c.mismos_musculos desc, c.en_comun desc, c.es_global, c.nombre, c.id)
    from candidatos c
   order by 3
   limit least(greatest(coalesce(p_limite, 4), 1), 10);
$$;
revoke execute on function public.ejercicios_equivalentes(uuid, uuid, integer) from public, anon, authenticated;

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
        'ejercicio_id', se.ejercicio_id,  -- Nuevo
        'nombre', e.nombre,
        'video_url', e.video_url,
        'instrucciones', e.instrucciones,
        'prescripcion', se.prescripcion,
        -- Nuevo: el ejercicio del plan, si lo cambió.
        'cambiado_de', (select o.nombre from public.ejercicios o where o.id = se.cambiado_de),
        -- Nuevo: a qué lo puede cambiar (vacío si el entreno está cerrado o ya marcó series de él).
        'equivalentes', case
          when v_sesion.estado <> 'en_curso'
            or exists (select 1 from public.sesion_series ss where ss.sesion_ejercicio_id = se.id and ss.completada)
          then '[]'::jsonb
          else (select coalesce(jsonb_agg(jsonb_build_object('id', q.id, 'nombre', q.nombre, 'original', q.original)
                                          order by q.original desc, q.posicion), '[]'::jsonb)
                  from (select o.id, o.nombre, true as original, 0::bigint as posicion
                          from public.ejercicios o where o.id = se.cambiado_de
                        union all
                        select x.id, x.nombre, false, x.posicion
                          from public.ejercicios_equivalentes(coalesce(se.cambiado_de, se.ejercicio_id), v_sesion.alumno_id, 5) x
                         where x.id <> se.ejercicio_id) q)
        end,
        'series', (select coalesce(jsonb_agg(jsonb_build_object(
              'id', ss.id, 'numero_serie', ss.numero_serie, 'peso', ss.peso, 'unidad_peso', ss.unidad_peso,
              'repeticiones', ss.repeticiones, 'completada', ss.completada,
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
 * Cambia un ejercicio del entreno en curso por un equivalente, o lo devuelve al original.
 * Solo mientras no haya marcado series de ese ejercicio. Las series vuelven a empezar: sin peso
 * (el del plan era para el otro ejercicio), sin repeticiones ni esfuerzo. Al volver al original,
 * recupera el peso que pedía el plan.
 */
create or replace function public.cambiar_mi_ejercicio(p_sesion_ejercicio_id uuid, p_ejercicio_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_fila     public.sesion_ejercicios;
  v_sesion   public.sesiones;
  v_original uuid;
begin
  select se.* into v_fila from public.sesion_ejercicios se where se.id = p_sesion_ejercicio_id;
  select s.* into v_sesion from public.sesiones s
   where s.id = v_fila.sesion_id and s.registrada_por_alumno
   for update;
  if v_fila.id is null or v_sesion.id is null then
    raise exception 'No autorizado.' using errcode = '42501';
  end if;
  perform public.alumno_de_mi_cuenta(v_sesion.alumno_id);
  if v_sesion.estado <> 'en_curso' then
    raise exception 'Este entreno ya está cerrado.' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.sesion_series ss where ss.sesion_ejercicio_id = v_fila.id and ss.completada) then
    raise exception 'Ya marcaste series de este ejercicio: termínalo o pídele el cambio a tu entrenador.' using errcode = 'P0001';
  end if;

  v_original := coalesce(v_fila.cambiado_de, v_fila.ejercicio_id);
  if p_ejercicio_id = v_fila.ejercicio_id then
    return;  -- ya es ese
  end if;

  if p_ejercicio_id = v_original then
    -- Vuelve al del plan, con el peso que pedía.
    update public.sesion_ejercicios set ejercicio_id = v_original, cambiado_de = null where id = v_fila.id;
    update public.sesion_series ss
       set peso = coalesce(
             (select ps.peso from public.plan_series ps
               where ps.plan_ejercicio_id = v_fila.plan_ejercicio_id and ps.numero_serie = ss.numero_serie),
             (v_fila.prescripcion->>'peso')::numeric),
           repeticiones = null, rpe = null
     where ss.sesion_ejercicio_id = v_fila.id;
    return;
  end if;

  if not exists (select 1 from public.ejercicios_equivalentes(v_original, v_sesion.alumno_id, 10) x where x.id = p_ejercicio_id) then
    raise exception 'Ese ejercicio no es un cambio equivalente.' using errcode = 'P0001';
  end if;

  update public.sesion_ejercicios set ejercicio_id = p_ejercicio_id, cambiado_de = v_original where id = v_fila.id;
  update public.sesion_series set peso = null, repeticiones = null, rpe = null where sesion_ejercicio_id = v_fila.id;
end;
$$;
revoke execute on function public.cambiar_mi_ejercicio(uuid, uuid) from public, anon;
grant execute on function public.cambiar_mi_ejercicio(uuid, uuid) to authenticated;

/**
 * El progreso del alumno con su cuenta: las series completadas de sus sesiones (mismas columnas
 * que historial_progreso_alumno, para calcular lo mismo en el servidor de Next) y su peso
 * corporal de las mediciones (incluye el que anota en la revisión semanal).
 */
create or replace function public.mi_progreso(p_alumno_id uuid, p_limite integer default 200)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_alumno public.alumnos := public.alumno_de_mi_cuenta(p_alumno_id);
begin
  return jsonb_build_object(
    'filas', (
      with s as (
        select se.id, coalesce(se.completada_en, se.programada_para) as fecha, se.plan_dia_id, se.rpe_sesion
          from public.sesiones se
         where se.alumno_id = v_alumno.id and se.estado = 'completada'
         order by se.completada_en desc nulls last
         limit least(greatest(coalesce(p_limite, 200), 1), 500)
      ),
      ej as (
        select x.id, x.sesion_id, x.ejercicio_id, x.orden
          from public.sesion_ejercicios x
         where x.sesion_id in (select s.id from s)
      ),
      grupos as (
        select em.ejercicio_id,
               array_agg(distinct g.nombre) filter (where em.rol = 'principal')  as principales,
               array_agg(distinct g.nombre) filter (where em.rol = 'secundario') as secundarios
          from public.ejercicios_musculos em
          join public.musculos m on m.id = em.musculo_id
          join public.grupos_musculares g on g.id = m.grupo_muscular_id
         where em.ejercicio_id in (select ej.ejercicio_id from ej)
         group by em.ejercicio_id
      )
      select coalesce(jsonb_agg(jsonb_build_object(
               'sesion_id', s.id,
               'fecha', s.fecha,
               'dia', pd.nombre,
               'rpe_sesion', s.rpe_sesion,
               'ejercicio_id', ej.ejercicio_id,
               'ejercicio', e.nombre,
               'grupos_principales', coalesce(gr.principales, '{}'),
               'grupos_secundarios', coalesce(gr.secundarios, '{}'),
               'numero_serie', ss.numero_serie,
               'peso_kg', case when ss.peso is null then null
                               when ss.unidad_peso = 'lb' then ss.peso * 0.45359237
                               else ss.peso end,
               'repeticiones', ss.repeticiones,
               'rpe', ss.rpe,
               'rir', ss.rir)
             order by s.fecha desc nulls last, s.id, ej.orden, ss.numero_serie), '[]'::jsonb)
        from s
        left join public.plan_dias pd on pd.id = s.plan_dia_id
        left join ej on ej.sesion_id = s.id
        left join public.sesion_series ss on ss.sesion_ejercicio_id = ej.id and ss.completada
        left join public.ejercicios e on e.id = ej.ejercicio_id
        left join grupos gr on gr.ejercicio_id = ej.ejercicio_id
    ),
    'peso', (
      select coalesce(jsonb_agg(jsonb_build_object('fecha', m.medido_en, 'valor', m.peso_kg) order by m.medido_en), '[]'::jsonb)
        from (select md.medido_en, md.peso_kg from public.mediciones md
               where md.alumno_id = v_alumno.id and md.peso_kg is not null
               order by md.medido_en desc limit 200) m
    )
  );
end;
$$;
revoke execute on function public.mi_progreso(uuid, integer) from public, anon;
grant execute on function public.mi_progreso(uuid, integer) to authenticated;
