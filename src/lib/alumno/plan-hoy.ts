import type { EjercicioDelDia } from "@/lib/supabase/tipos-bd";

/** Token del enlace de acceso: 48 caracteres hex (24 bytes aleatorios). */
export const esTokenAcceso = (valor: unknown): valor is string => typeof valor === "string" && /^[0-9a-f]{48}$/.test(valor);

const decimal = (valor: number) => new Intl.NumberFormat("es-CO", { maximumFractionDigits: 2 }).format(valor);

/** "90 s", "2 min", "1 min 30 s". */
export function descanso(segundos: number | null | undefined) {
  if (segundos === null || segundos === undefined) return null;
  if (segundos < 60) return `${segundos} s`;
  const minutos = Math.floor(segundos / 60);
  const resto = segundos % 60;
  return resto ? `${minutos} min ${resto} s` : `${minutos} min`;
}

/** Lo que el alumno tiene que hacer, en una línea: "4 × 8 · 60 kg · RIR 2 · descanso 90 s". */
export function prescripcion(e: Pick<EjercicioDelDia, "series" | "repeticiones" | "peso" | "unidad_peso" | "rir" | "rpe" | "tempo" | "descanso_segundos">) {
  const reps = e.repeticiones?.trim() || null;
  const volumen = e.series ? `${e.series} × ${reps ?? "?"}` : reps;
  const pausa = descanso(e.descanso_segundos);
  return [
    volumen,
    e.peso !== null && e.peso !== undefined ? `${decimal(e.peso)} ${e.unidad_peso}` : null,
    e.rir !== null && e.rir !== undefined ? `RIR ${decimal(e.rir)}` : null,
    e.rpe !== null && e.rpe !== undefined ? `RPE ${decimal(e.rpe)}` : null,
    e.tempo?.trim() ? `tempo ${e.tempo.trim()}` : null,
    pausa ? `descanso ${pausa}` : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

/** Solo se enlazan videos https: el campo lo escribe el entrenador a mano. */
export function videoSeguro(url: string | null | undefined) {
  if (!url) return null;
  try {
    const u = new URL(url);
    return u.protocol === "https:" ? u.toString() : null;
  } catch {
    return null;
  }
}
