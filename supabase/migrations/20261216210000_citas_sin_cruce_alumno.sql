-- ============================================================
-- Un alumno no tiene dos citas a la misma hora
--   Como citas_sin_cruce_entrenador, pero por alumno: aunque las agenden entrenadores
--   distintos del espacio (o una la reserve el alumno desde su app), dos citas vigentes del
--   mismo alumno no se cruzan. Las canceladas, reprogramadas o "no asistió" no cuentan.
--   Las pantallas, el bot y las reservas ya tratan la violación (23P01) como un cruce.
-- ============================================================

alter table public.citas add constraint citas_sin_cruce_alumno exclude using gist (
  alumno_id with =,
  tstzrange(inicia_en, termina_en) with &&
) where (estado not in ('cancelada', 'reprogramada', 'no_asistio'));
