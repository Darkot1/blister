-- Índices para claves foráneas sin índice que se usan en uniones y borrados en cascada
-- (aviso "unindexed_foreign_keys" de Supabase). Solo crea índices: nada destructivo.
-- Se cubren las tablas de uso diario (citas, sesiones, planes, solicitudes, juntas);
-- las columnas de autoría (`creado_por`, `registrado_por`…) se dejan: casi no se filtran.

create index if not exists citas_alumno_org_idx
  on public.citas (alumno_id, organizacion_id);
create index if not exists citas_org_entrenador_idx
  on public.citas (organizacion_id, entrenador_id);
create index if not exists citas_sesion_org_alumno_idx
  on public.citas (sesion_id, organizacion_id, alumno_id) where sesion_id is not null;

create index if not exists sesiones_alumno_org_idx
  on public.sesiones (alumno_id, organizacion_id);
create index if not exists sesiones_plan_org_alumno_idx
  on public.sesiones (plan_id, organizacion_id, alumno_id) where plan_id is not null;

create index if not exists sesion_ejercicios_plan_ejercicio_idx
  on public.sesion_ejercicios (plan_ejercicio_id) where plan_ejercicio_id is not null;

create index if not exists planes_alumno_org_idx
  on public.planes (alumno_id, organizacion_id);
create index if not exists planes_plantilla_origen_idx
  on public.planes (plantilla_origen_id) where plantilla_origen_id is not null;

create index if not exists solicitudes_alumno_org_idx
  on public.solicitudes (alumno_id, organizacion_id) where alumno_id is not null;

create index if not exists juntas_alumno_org_idx
  on public.juntas (alumno_id, organizacion_id) where alumno_id is not null;
