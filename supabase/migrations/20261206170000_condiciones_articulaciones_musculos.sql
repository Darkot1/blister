-- ============================================================
-- Lesiones y condiciones del alumno: qué músculos carga cada articulación
-- (para avisar en el constructor cuando un ejercicio pasa por una zona
-- lesionada) e índices de las claves foráneas de condiciones_alumno.
-- Solo aditiva: crea una tabla de catálogo, sus políticas y dos índices.
--
-- Una condición puede apuntar a una región (regiones_corporales) o a una
-- articulación. La región ya llega a sus músculos por grupos_musculares;
-- la articulación necesita esta relación porque los músculos que la cruzan
-- son de varias regiones (la rodilla: cuádriceps, isquiotibiales, gemelos).
-- ============================================================

create table if not exists public.articulaciones_musculos (
  articulacion_id uuid not null references public.articulaciones(id) on delete cascade,
  musculo_id      uuid not null references public.musculos(id) on delete cascade,
  primary key (articulacion_id, musculo_id)
);
comment on table public.articulaciones_musculos is
  'Músculos que cruzan o cargan cada articulación (catálogo global). Sirve para avisar, no para diagnosticar.';

create index if not exists articulaciones_musculos_musculo_idx
  on public.articulaciones_musculos (musculo_id);

-- Catálogo global de solo lectura: lo siembran las migraciones, nadie lo escribe desde la app.
alter table public.articulaciones_musculos enable row level security;
create policy articulaciones_musculos_ver on public.articulaciones_musculos
  for select to authenticated using (true);

insert into public.articulaciones_musculos (articulacion_id, musculo_id)
select a.id, m.id
from (values
  ('columna_cervical', 'esternocleidomastoideo'),
  ('columna_cervical', 'trapecio_superior'),
  ('columna_cervical', 'elevador_escapula'),
  ('hombro', 'deltoides_anterior'),
  ('hombro', 'deltoides_lateral'),
  ('hombro', 'deltoides_posterior'),
  ('hombro', 'manguito_rotador'),
  ('hombro', 'pectoral_clavicular'),
  ('hombro', 'pectoral_esternal'),
  ('hombro', 'dorsal_ancho'),
  ('hombro', 'redondo_mayor'),
  ('hombro', 'biceps_braquial'),
  ('hombro', 'triceps_braquial'),
  ('codo', 'biceps_braquial'),
  ('codo', 'braquial'),
  ('codo', 'braquiorradial'),
  ('codo', 'triceps_braquial'),
  ('muneca', 'flexores_antebrazo'),
  ('muneca', 'extensores_antebrazo'),
  ('columna_toracica', 'trapecio_medio_inferior'),
  ('columna_toracica', 'romboides'),
  ('columna_toracica', 'erectores_espinales'),
  ('columna_toracica', 'multifidos'),
  ('columna_lumbar', 'erectores_espinales'),
  ('columna_lumbar', 'cuadrado_lumbar'),
  ('columna_lumbar', 'multifidos'),
  ('columna_lumbar', 'psoas_iliaco'),
  ('cadera', 'gluteo_mayor'),
  ('cadera', 'gluteo_medio'),
  ('cadera', 'gluteo_menor'),
  ('cadera', 'piriforme'),
  ('cadera', 'psoas_iliaco'),
  ('cadera', 'aductores'),
  ('cadera', 'tensor_fascia_lata'),
  ('cadera', 'isquiotibiales'),
  ('cadera', 'cuadriceps'),
  ('rodilla', 'cuadriceps'),
  ('rodilla', 'isquiotibiales'),
  ('rodilla', 'gastrocnemio'),
  ('tobillo', 'gastrocnemio'),
  ('tobillo', 'soleo'),
  ('tobillo', 'tibial_anterior')
) as r(articulacion, musculo)
join public.articulaciones a on a.slug = r.articulacion
join public.musculos m on m.slug = r.musculo and m.organizacion_id is null
on conflict do nothing;

-- Claves foráneas de condiciones_alumno sin índice (on delete set null las recorre).
create index if not exists condiciones_alumno_region_idx
  on public.condiciones_alumno (region_corporal_id) where region_corporal_id is not null;
create index if not exists condiciones_alumno_articulacion_idx
  on public.condiciones_alumno (articulacion_id) where articulacion_id is not null;
