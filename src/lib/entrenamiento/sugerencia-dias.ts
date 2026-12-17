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
    const ordenadas = suyas.toSorted((a, b) => a.iniciaEn.localeCompare(b.iniciaEn));
    const indiceDe = (c: CitaParaSugerir) =>
      c.rutina?.planId === plan.id ? plan.dias.findIndex((d) => d.orden === c.rutina!.orden) : -1;
    // Índice del último día entrenado o sugerido antes de la cita que se mira.
    let ultimo: number;
    // Si más adelante hay una cita con día, las de antes terminan justo antes de ese día
    // (el "le toca" del plan ya cuenta esa cita y quedaría adelantado). Si no, empiezan por el que le toca.
    const ancla = ordenadas.findIndex((c) => indiceDe(c) >= 0);
    if (ancla >= 0) {
      const sinDiaAntes = ordenadas.slice(0, ancla).filter((c) => !c.rutina).length;
      ultimo = (((indiceDe(ordenadas[ancla]) - sinDiaAntes - 1) % n) + n) % n;
    } else {
      ultimo = (Math.max(0, plan.dias.findIndex((d) => d.id === plan.siguienteDiaId)) - 1 + n) % n;
    }
    for (const c of ordenadas) {
      if (c.rutina) {
        const i = indiceDe(c);
        if (i >= 0) ultimo = i;
        continue;
      }
      const i = (ultimo + 1) % n;
      sugeridos.set(c.id, plan.dias[i].id);
      ultimo = i;
    }
  }
  return sugeridos;
}
