-- Color de señal de la app elegido por cada usuario (Ajustes → Apariencia), guardado en su cuenta
-- para que lo siga en todos sus dispositivos. Sin elegir, el naranja de la identidad.
-- Los tonos de cada color viven en globals.css (`data-acento`); aquí solo el nombre.
-- RLS: lo cubre perfiles_editar_propio (cada usuario solo actualiza su propia fila).

alter table public.perfiles
  add column if not exists acento text not null default 'naranja';

alter table public.perfiles
  drop constraint if exists perfiles_acento_valido;

alter table public.perfiles
  add constraint perfiles_acento_valido check (acento in (
    'naranja', 'azul', 'verde', 'violeta', 'frambuesa', 'turquesa',
    'ambar', 'lima', 'cielo', 'indigo', 'magenta', 'oliva'
  ));
