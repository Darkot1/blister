/**
 * Filtro por equipamiento: "tengo mancuernas y una banda, ¿qué puedo hacer?".
 * Un ejercicio se puede hacer si todo su material está entre lo disponible. El peso corporal
 * siempre cuenta como disponible: quien tiene mancuernas también puede hacer flexiones.
 */

export const PESO_CORPORAL = "peso_corporal";

/** Atajos frecuentes; solo se muestran los slugs que existen en el catálogo. */
export const ATAJOS_EQUIPO = [
  { clave: "sin-material", etiqueta: "Sin material", slugs: [PESO_CORPORAL] },
  { clave: "en-casa", etiqueta: "En casa", slugs: [PESO_CORPORAL, "mancuernas", "banda_elastica", "kettlebell"] },
] as const;

/** Equipos pedidos en la URL (`?equipo=a,b`), sin repetidos ni slugs desconocidos. */
export function leerEquipo(valor: unknown, validos: Set<string>): string[] {
  if (typeof valor !== "string") return [];
  return [...new Set(valor.split(",").filter((s) => validos.has(s)))];
}

/** ¿Se puede hacer con lo disponible? Sin selección no se filtra. Sin material registrado, sí. */
export function sePuedeHacer(equipoDelEjercicio: readonly string[] | undefined, disponibles: ReadonlySet<string>) {
  if (!disponibles.size || !equipoDelEjercicio?.length) return true;
  return equipoDelEjercicio.every((s) => s === PESO_CORPORAL || disponibles.has(s));
}

/**
 * Por cada equipo, cuántos ejercicios lo usan y se pueden hacer si se suma a la selección:
 * lo que "aporta" ese material. `ejercicios` ya viene filtrado por lo demás (tipo).
 */
export function contarPorEquipo(
  ejercicios: readonly { id: string }[],
  equipoDe: ReadonlyMap<string, readonly string[]>,
  seleccion: readonly string[],
  opciones: readonly string[],
) {
  const cuenta = new Map<string, number>();
  for (const slug of opciones) {
    const disponibles = new Set([...seleccion, slug]);
    let n = 0;
    for (const e of ejercicios) {
      const equipo = equipoDe.get(e.id);
      if (equipo?.includes(slug) && sePuedeHacer(equipo, disponibles)) n++;
    }
    cuenta.set(slug, n);
  }
  return cuenta;
}

/** El atajo cuya selección coincide exactamente con la actual, si lo hay. */
export function atajoActivo(seleccion: readonly string[], existentes: ReadonlySet<string>) {
  const actual = new Set(seleccion);
  return ATAJOS_EQUIPO.find((a) => {
    const slugs = a.slugs.filter((s) => existentes.has(s));
    return slugs.length > 0 && slugs.length === actual.size && slugs.every((s) => actual.has(s));
  });
}

/** Los slugs de un atajo que existen en el catálogo. */
export const slugsDeAtajo = (atajo: (typeof ATAJOS_EQUIPO)[number], existentes: ReadonlySet<string>) =>
  atajo.slugs.filter((s) => existentes.has(s));
