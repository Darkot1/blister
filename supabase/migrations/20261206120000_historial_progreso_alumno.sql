-- Progreso del alumno en una sola consulta.
--
-- Antes, /progreso?alumno=… armaba el historial con 3 viajes encadenados a PostgREST
-- (sesiones → sesion_ejercicios → sesion_series + nombres), y los dos últimos en lotes
-- de 100 ids en serie: con 200 sesiones eran 10–15 peticiones. Esta función devuelve
-- las series completadas ya planas (una fila por serie), con el peso en kg y los grupos
-- musculares de cada ejercicio, para calcular en el servidor de Next:
--   1RM estimado, carga máxima, volumen, RPE/RIR medio y series semanales por grupo.
--
-- Seguridad: security invoker, así que aplican las políticas RLS de sesiones,
-- sesion_ejercicios, sesion_series, ejercicios y ejercicios_musculos del usuario que
-- llama. Además se comprueba acceso_alumno() de forma explícita: un id de alumno de
-- otra organización devuelve cero filas. Nada destructivo: solo crea un índice y una función.

-- historialSesiones filtra por alumno + estado y ordena por completada_en: el índice
-- existente (alumno_id, iniciada_en) no sirve para ese orden.
create index if not exists sesiones_alumno_completada_idx
  on public.sesiones (alumno_id, completada_en desc)
  where estado = 'completada';

create or replace function public.historial_progreso_alumno(p_alumno_id uuid, p_limite integer default 200)
returns table (
  sesion_id          uuid,
  fecha              timestamptz,
  dia                text,
  rpe_sesion         numeric,
  ejercicio_id       uuid,
  ejercicio          text,
  grupos_principales text[],
  grupos_secundarios text[],
  numero_serie       integer,
  peso_kg            numeric,
  repeticiones       integer,
  rpe                numeric,
  rir                numeric
)
language sql stable security invoker set search_path = ''
as $$
  with s as (
    select se.id, coalesce(se.completada_en, se.programada_para) as fecha, se.plan_dia_id, se.rpe_sesion
    from public.sesiones se
    where se.alumno_id = p_alumno_id
      and se.estado = 'completada'
      and public.acceso_alumno(p_alumno_id)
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
  select s.id,
         s.fecha,
         pd.nombre,
         s.rpe_sesion,
         ej.ejercicio_id,
         e.nombre,
         coalesce(gr.principales, '{}'),
         coalesce(gr.secundarios, '{}'),
         ss.numero_serie,
         case when ss.peso is null then null
              when ss.unidad_peso = 'lb' then ss.peso * 0.45359237
              else ss.peso end,
         ss.repeticiones,
         ss.rpe,
         ss.rir
  from s
  left join public.plan_dias pd on pd.id = s.plan_dia_id
  left join ej on ej.sesion_id = s.id
  left join public.sesion_series ss on ss.sesion_ejercicio_id = ej.id and ss.completada
  left join public.ejercicios e on e.id = ej.ejercicio_id
  left join grupos gr on gr.ejercicio_id = ej.ejercicio_id
  order by s.fecha desc nulls last, s.id, ej.orden, ss.numero_serie;
$$;

revoke execute on function public.historial_progreso_alumno(uuid, integer) from public, anon;
grant execute on function public.historial_progreso_alumno(uuid, integer) to authenticated;
