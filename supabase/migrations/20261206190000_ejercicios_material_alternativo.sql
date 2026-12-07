-- Filtro por equipamiento: un ejercicio se puede hacer si TODO su material está disponible.
-- Cuatro ejercicios globales listaban materiales alternativos como si hicieran falta los dos
-- (la sentadilla goblet pedía mancuernas Y kettlebell). Se deja el material más común de cada uno.
-- Idempotente: si la fila ya no está, no hace nada.

delete from public.ejercicios_equipamiento ee
using public.ejercicios e, public.equipamiento q
where ee.ejercicio_id = e.id
  and ee.equipamiento_id = q.id
  and e.es_global
  and (lower(e.nombre), q.slug) in (
    ('sentadilla goblet', 'kettlebell'),   -- queda: mancuernas
    ('paseo del granjero', 'kettlebell'),  -- queda: mancuernas
    ('jalón al pecho', 'maquina'),         -- queda: polea
    ('pallof press', 'polea')              -- queda: banda elástica (se hace en casa y en el gimnasio)
  );
