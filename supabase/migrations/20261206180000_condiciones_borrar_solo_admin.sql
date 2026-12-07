-- Lesiones y condiciones: el historial de salud de un alumno solo lo borran el propietario o un
-- admin del espacio, igual que las mediciones. Antes `condiciones_acceso` era `for all` y cualquier
-- miembro (también un asistente) podía borrar una lesión registrada. Ver, crear, editar y dar de
-- alta siguen abiertos a todo el equipo del alumno.

drop policy if exists condiciones_acceso on public.condiciones_alumno;

create policy condiciones_ver on public.condiciones_alumno for select to authenticated
  using (public.acceso_alumno(alumno_id));
create policy condiciones_crear on public.condiciones_alumno for insert to authenticated
  with check (public.acceso_alumno(alumno_id));
create policy condiciones_editar on public.condiciones_alumno for update to authenticated
  using (public.acceso_alumno(alumno_id)) with check (public.acceso_alumno(alumno_id));
create policy condiciones_eliminar on public.condiciones_alumno for delete to authenticated
  using (exists (select 1 from public.alumnos a where a.id = alumno_id
                 and public.tiene_rol_org(a.organizacion_id, array['propietario', 'admin'])));
