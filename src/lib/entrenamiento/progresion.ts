// Progresión de carga: qué peso proponer para la próxima vez, según lo que el alumno hizo la última
// vez y el esfuerzo que marcó en cada serie. Doble progresión: primero más repeticiones dentro del
// rango del plan; al llegar al tope con margen, más peso. Todo determinista y sin IA: sugiere, el
// entrenador decide si lo pasa al plan.

export type Unidad = "kg" | "lb";

/** Una serie hecha, con el peso ya en la unidad del plan. `rpe` es el esfuerzo de 1 a 10 (10 = al fallo). */
export type SerieHecha = { peso: number | null; reps: number | null; rpe: number | null };

export type Sugerencia =
  | { accion: "subir" | "mantener" | "bajar"; desde: number; peso: number; motivo: string }
  | { accion: "sin_datos"; motivo: string };

/** "8-12", "8–12", "8 a 12" → {min: 8, max: 12}; "10" → {min: 10, max: 10}; "AMRAP" o "30s" → null. */
export function rangoReps(texto: string | null | undefined) {
  const m = texto?.trim().match(/^(\d{1,3})(?:\s*(?:-|–|a)\s*(\d{1,3}))?$/i);
  if (!m) return null;
  const a = Number(m[1]);
  const b = m[2] ? Number(m[2]) : a;
  if (a < 1) return null;
  return { min: Math.min(a, b), max: Math.max(a, b) };
}

/** Salto de carga: pequeño con poco peso (mancuernas ligeras), estándar con más. */
export function pasoDe(peso: number, unidad: Unidad) {
  return unidad === "lb" ? (peso < 45 ? 2.5 : 5) : peso < 20 ? 1 : 2.5;
}

const redondear = (valor: number, paso: number) => Math.round(valor / paso) * paso;
const fmt = (n: number) => String(Math.round(n * 100) / 100).replace(".", ",");
const reservaDe = (rpe: number) => 10 - rpe;

/**
 * Propone el peso de la próxima vez para un ejercicio.
 * `rirObjetivo` son las repeticiones que el plan pide dejar en reserva (2 si el plan no dice).
 */
export function sugerirCarga(
  plan: { repeticiones: string | null; rir: number | null; unidad: Unidad },
  hechas: SerieHecha[],
): Sugerencia {
  const rango = rangoReps(plan.repeticiones);
  if (!rango) return { accion: "sin_datos", motivo: "El plan no fija un número de repeticiones." };
  const validas = hechas.filter((s): s is { peso: number; reps: number; rpe: number | null } => s.peso !== null && s.peso > 0 && s.reps !== null);
  if (!validas.length) return { accion: "sin_datos", motivo: "Todavía no hay series con peso registradas." };

  const carga = Math.max(...validas.map((s) => s.peso));
  const deTrabajo = validas.filter((s) => Math.abs(s.peso - carga) < 0.01);
  const minReps = Math.min(...deTrabajo.map((s) => s.reps));
  const reservas = deTrabajo.flatMap((s) => (s.rpe !== null ? [reservaDe(s.rpe)] : []));
  const reserva = reservas.length ? reservas.reduce((a, b) => a + b, 0) / reservas.length : null;
  // Para subir cuenta la serie más justa: todas deben dejar el margen del plan.
  const reservaMin = reservas.length ? Math.min(...reservas) : null;
  const objetivo = plan.rir ?? 2;
  const paso = pasoDe(carga, plan.unidad);
  const u = plan.unidad;

  if (minReps >= rango.max) {
    if (reservaMin !== null && reservaMin < objetivo) {
      return {
        accion: "mantener",
        desde: carga,
        peso: carga,
        motivo: `Llegó a ${rango.max} repeticiones, pero muy al límite: que las repita con más margen antes de subir.`,
      };
    }
    const saltos = reservaMin !== null && reservaMin >= objetivo + 2 ? 2 : 1;
    const peso = redondear(carga, paso) + paso * saltos;
    const margen = reservaMin !== null ? ` y le sobraban al menos ${fmt(Math.round(reservaMin))}` : "";
    return {
      accion: "subir",
      desde: carga,
      peso,
      motivo: `Hizo ${rango.max} o más repeticiones en todas las series con ${fmt(carga)} ${u}${margen}.`,
    };
  }

  if (minReps < rango.min && (reserva === null || reserva <= objetivo)) {
    const peso = Math.max(paso, Math.min(redondear(carga * 0.95, paso), carga - paso));
    return {
      accion: "bajar",
      desde: carga,
      peso,
      motivo: `Con ${fmt(carga)} ${u} no llegó a ${rango.min} repeticiones en alguna serie.`,
    };
  }

  return {
    accion: "mantener",
    desde: carga,
    peso: carga,
    motivo:
      reserva !== null && reserva < objetivo - 1
        ? `Le costó mucho: mismo peso hasta que llegue a ${rango.max} repeticiones con margen.`
        : `Mismo peso hasta que llegue a ${rango.max} repeticiones en todas las series.`,
  };
}
