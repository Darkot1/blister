-- Índices para las listas paginadas de Sesiones. Solo crea índices: nada destructivo.
--
-- 1. Historial de un alumno (/sesiones?alumno=…) y sesiones recientes de cada alumno en el
--    índice de /sesiones (embebido con limit por alumno): filtran por alumno_id y ordenan por
--    programada_para desc nulls last, id (orden estable para .range()). El índice existente
--    (alumno_id, iniciada_en desc) no sirve para ese orden.
create index if not exists sesiones_alumno_programada_idx
  on public.sesiones (alumno_id, programada_para desc nulls last, id);

-- 2. Sesiones en curso del espacio (van primero en /sesiones): son pocas a la vez, así que
--    un índice parcial pequeño evita recorrer todas las sesiones del espacio.
create index if not exists sesiones_org_en_curso_idx
  on public.sesiones (organizacion_id)
  where estado = 'en_curso';
