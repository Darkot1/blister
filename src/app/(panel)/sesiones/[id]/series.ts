import { numero } from "@/lib/formato";
import type { Serie } from "@/lib/entrenamiento/sesiones";

export type Edicion = { peso: string; repeticiones: string; completada: boolean };

export const SIN_RED = "Sin conexión: no se pudo guardar. Revisa la señal y toca Reintentar.";

/** Con coma decimal, como se escribe en Colombia ("52,5"); al guardar se aceptan coma o punto. */
export const texto = (v: number | null) => (v === null ? "" : String(v).replace(".", ","));

export const aNumero = (v: string) => {
  const n = Number(v.replace(",", ".").trim());
  return v.trim() === "" || !Number.isFinite(n) ? null : n;
};

/** "8-12" → 8: al marcar una serie sin repeticiones se toma lo pedido. */
export const repsObjetivo = (r: string | null | undefined) => {
  const n = Number.parseInt(r ?? "", 10);
  return Number.isFinite(n) ? n : null;
};

export const dosCifras = (n: number) => String(n).padStart(2, "0");

export const edicionDe = (s: Serie): Edicion => ({ peso: texto(s.peso), repeticiones: texto(s.repeticiones), completada: s.completada });

/** "80 kg × 8 · 8 · 7" (mismas cargas) o "80×8 · 85×6" (cargas distintas). */
export function resumenSeries(series: Serie[]) {
  if (!series.length) return "";
  const pesos = new Set(series.map((s) => s.peso));
  const unidad = series[0].unidad_peso;
  if (pesos.size === 1 && series[0].peso !== null) return `${numero(series[0].peso)} ${unidad} × ${series.map((s) => s.repeticiones ?? "—").join(" · ")}`;
  return series.map((s) => `${s.peso !== null ? numero(s.peso) : "—"}×${s.repeticiones ?? "—"}`).join(" · ") + ` ${unidad}`;
}
