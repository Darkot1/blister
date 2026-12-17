import type { PlanActivo } from "./planes";

type CitaParaSugerir = {
  id: string;
  alumnoId: string;
  tipo: string;
  estado: string;
  iniciaEn: string;
  /** Día ya elegido en la cita (de qué plan y su orden), o null. */
  rutina: { planId: string; orden: number } | null;
};

const NO_CUENTAN = new Set(["cancelada", "no_asistio"]);

/**
 * Qué día del plan sugerir en cada cita de entrenamiento que aún no tiene uno: siguen en orden.
 * Si un alumno tiene 3 citas sin día y su plan tiene 3 días, la primera sugiere el que le toca,
 * la segunda el siguiente y la tercera el otro (antes las tres sugerían el mismo).
 * Una cita que ya tiene día marca desde dónde siguen las de después. Cita → id del día sugerido.
 */
export function diasSugeridos(citas: CitaParaSugerir[], planes: Map<string, PlanActivo>) {
  const sugeridos = new Map<string, string>();
  const porAlumno = Map.groupBy(
    citas.filter((c) => c.tipo === "entrenamiento" && !NO_CUENTAN.has(c.estado)),
    (c) => c.alumnoId,
  );
  for (const [alumnoId, suyas] of porAlumno) {
    const plan = planes.get(alumnoId);
    if (!plan?.dias.length) continue;
    const n = plan.dias.length;
    const indiceSiguiente = Math.max(0, plan.dias.findIndex((d) => d.id === plan.siguienteDiaId));
    // Índice del último día entrenado o sugerido antes de la cita que se mira; null si aún no hay.
    let ultimo: number | null = null;
    for (const c of suyas.toSorted((a, b) => a.iniciaEn.localeCompare(b.iniciaEn))) {
      if (c.rutina) {
        if (c.rutina.planId === plan.id) {
          const i = plan.dias.findIndex((d) => d.orden === c.rutina!.orden);
          if (i >= 0) ultimo = i;
        }
        continue;
      }
      const i = ultimo === null ? indiceSiguiente : (ultimo + 1) % n;
      sugeridos.set(c.id, plan.dias[i].id);
      ultimo = i;
    }
  }
  return sugeridos;
}
