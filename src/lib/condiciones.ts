// Lesiones y condiciones del alumno: etiquetas y reglas puras (sirven en servidor y cliente).
// No es un diagnóstico: el aviso ayuda al entrenador a decidir, nunca bloquea.

import type { CondicionFila } from "@/lib/supabase/tipos-bd";

export const TIPOS_CONDICION = ["lesion", "dolor", "limitacion", "restriccion", "otro"] as const;
export const SEVERIDADES = ["leve", "moderada", "alta"] as const;

export type TipoCondicion = (typeof TIPOS_CONDICION)[number];
export type Severidad = (typeof SEVERIDADES)[number];

export const ETIQUETA_TIPO_CONDICION: Record<TipoCondicion, string> = {
  lesion: "Lesión",
  dolor: "Dolor",
  limitacion: "Limitación",
  restriccion: "Restricción",
  otro: "Otro",
};

export const ETIQUETA_SEVERIDAD: Record<Severidad, string> = {
  leve: "Leve",
  moderada: "Moderada",
  alta: "Alta",
};

/** Color de estado en el mapa y los avisos: nunca el de la selección (tinta) ni el acento. */
export type NivelCondicion = "aviso" | "peligro";

export const nivelDe = (severidad: CondicionFila["severidad"]): NivelCondicion => (severidad === "alta" ? "peligro" : "aviso");

export const ETIQUETA_NIVEL: Record<NivelCondicion, string> = {
  aviso: "Precaución",
  peligro: "Precaución alta",
};

/** El más grave de dos niveles. */
export const masGrave = (a: NivelCondicion | undefined, b: NivelCondicion): NivelCondicion => (a === "peligro" || b === "peligro" ? "peligro" : "aviso");

/** Condición activa resumida para avisar en el constructor y en el registro de sesión. */
export type CondicionAviso = {
  id: string;
  alumnoId: string;
  /** "Lesión · Rodilla" */
  etiqueta: string;
  descripcion: string;
  nivel: NivelCondicion;
  /** Slugs de los músculos de su zona (vacío si no tiene zona). */
  musculos: string[];
};

export type AvisoEjercicio = { condicion: CondicionAviso; musculos: string[] };

/**
 * Condiciones que toca un ejercicio: las que tienen en su zona alguno de los músculos que trabaja
 * (con cualquier rol: un estabilizador también carga la articulación). Las más graves primero.
 */
export function avisosDeEjercicio(musculosEjercicio: string[], condiciones: CondicionAviso[]): AvisoEjercicio[] {
  if (!condiciones.length || !musculosEjercicio.length) return [];
  const propios = new Set(musculosEjercicio);
  return condiciones
    .map((condicion) => ({ condicion, musculos: condicion.musculos.filter((m) => propios.has(m)) }))
    .filter((a) => a.musculos.length > 0)
    .sort((a, b) => (a.condicion.nivel === b.condicion.nivel ? 0 : a.condicion.nivel === "peligro" ? -1 : 1));
}

/** "Lesión · Rodilla", "Dolor" (sin zona). */
export function etiquetaCondicion(tipo: TipoCondicion, zona: string | null) {
  return zona ? `${ETIQUETA_TIPO_CONDICION[tipo]} · ${zona}` : ETIQUETA_TIPO_CONDICION[tipo];
}
