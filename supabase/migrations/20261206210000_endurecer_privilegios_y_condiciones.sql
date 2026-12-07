-- ============================================================
-- Endurecimiento tras la auditoría de diciembre. No cambia lo que la app puede hacer.
--
-- 1. Privilegios de tabla. El `revoke all ... from anon` de 20261007000200 solo alcanzó a las
--    tablas que existían entonces; las creadas después heredaron los privilegios por defecto de
--    Supabase (todos, TRUNCATE incluido, para anon y authenticated). Hoy no se explota: RLS no
--    deja ver ni escribir filas a anon y PostgREST no expone TRUNCATE. Pero TRUNCATE se salta RLS,
--    y basta una política mal escrita para abrir una tabla. Se quita en todas y en las futuras.
--    Visitantes sin sesión (página pública, formulario, Telegram) entran solo por funciones
--    security definer: no necesitan privilegios de tabla.
--
-- 2. Una lesión no cambia de alumno. `condiciones_alumno` no tiene organizacion_id y la política
--    de update comprueba el alumno de destino, no que sea el mismo: quien pertenece a dos espacios
--    podría mover la lesión de un alumno de uno al otro con un PATCH directo. La app nunca cambia
--    el alumno de una condición. (Quitar UPDATE de la columna no sirve mientras haya UPDATE de tabla.)
-- ============================================================

-- 1. Privilegios de tabla
revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;
revoke truncate, references, trigger on all tables in schema public from authenticated;

alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke all on sequences from anon;
alter default privileges in schema public revoke truncate, references, trigger on tables from authenticated;

-- 2. Una condición no cambia de alumno
create or replace function public.condicion_sin_cambio_de_alumno()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.alumno_id is distinct from old.alumno_id then
    raise exception 'Una condición no puede pasar a otro alumno' using errcode = '42501';
  end if;
  return new;
end
$$;

-- Función de trigger: no debe poder llamarse por /rest/v1/rpc (ver 20261007000500).
revoke execute on function public.condicion_sin_cambio_de_alumno() from public, anon, authenticated;

drop trigger if exists condicion_sin_cambio_de_alumno on public.condiciones_alumno;
create trigger condicion_sin_cambio_de_alumno
  before update of alumno_id on public.condiciones_alumno
  for each row execute function public.condicion_sin_cambio_de_alumno();
