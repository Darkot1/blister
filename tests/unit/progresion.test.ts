import { describe, expect, it } from "vitest";
import { pasoDe, rangoReps, sugerirCarga } from "@/lib/entrenamiento/progresion";

const plan = { repeticiones: "8-12", rir: 2, unidad: "kg" as const };
const series = (peso: number, reps: number[], rpe: number | null = null) => reps.map((r) => ({ peso, reps: r, rpe }));

describe("rangoReps", () => {
  it("lee rangos y números sueltos", () => {
    expect(rangoReps("8-12")).toEqual({ min: 8, max: 12 });
    expect(rangoReps("8 – 12")).toEqual({ min: 8, max: 12 });
    expect(rangoReps("6 a 8")).toEqual({ min: 6, max: 8 });
    expect(rangoReps("10")).toEqual({ min: 10, max: 10 });
  });
  it("ignora lo que no es un número de repeticiones", () => {
    expect(rangoReps("AMRAP")).toBeNull();
    expect(rangoReps("30s")).toBeNull();
    expect(rangoReps(null)).toBeNull();
    expect(rangoReps("0")).toBeNull();
  });
});

describe("pasoDe", () => {
  it("usa saltos pequeños con poco peso", () => {
    expect(pasoDe(12, "kg")).toBe(1);
    expect(pasoDe(60, "kg")).toBe(2.5);
    expect(pasoDe(30, "lb")).toBe(2.5);
    expect(pasoDe(135, "lb")).toBe(5);
  });
});

describe("sugerirCarga", () => {
  it("sube cuando llega al tope del rango con el margen del plan", () => {
    const s = sugerirCarga(plan, series(60, [12, 12, 12], 8));
    expect(s).toMatchObject({ accion: "subir", desde: 60, peso: 62.5 });
  });

  it("sube el doble si le sobraba mucho", () => {
    expect(sugerirCarga(plan, series(60, [12, 12, 12], 6))).toMatchObject({ accion: "subir", peso: 65 });
  });

  it("sube un salto si no marcó esfuerzo", () => {
    expect(sugerirCarga(plan, series(60, [12, 12, 13]))).toMatchObject({ accion: "subir", peso: 62.5 });
  });

  it("mantiene si llegó al tope pero al fallo", () => {
    expect(sugerirCarga(plan, series(60, [12, 12, 12], 10))).toMatchObject({ accion: "mantener", peso: 60 });
  });

  it("mantiene si una serie quedó al fallo aunque el promedio deje margen", () => {
    const hechas = [...series(60, [12], 10), ...series(60, [12, 12], 6)];
    expect(sugerirCarga(plan, hechas)).toMatchObject({ accion: "mantener", peso: 60 });
  });

  it("mantiene dentro del rango", () => {
    expect(sugerirCarga(plan, series(60, [10, 9, 9], 8))).toMatchObject({ accion: "mantener", peso: 60 });
  });

  it("baja si no llega al mínimo", () => {
    expect(sugerirCarga(plan, series(60, [8, 7, 6], 10))).toMatchObject({ accion: "bajar", desde: 60, peso: 57.5 });
  });

  it("no baja si no llegó al mínimo pero dice que le sobraba", () => {
    expect(sugerirCarga(plan, series(60, [7, 7, 7], 5))).toMatchObject({ accion: "mantener" });
  });

  it("toma la carga más alta como la de trabajo", () => {
    const hechas = [...series(40, [12]), ...series(60, [12, 12], 8)];
    expect(sugerirCarga(plan, hechas)).toMatchObject({ accion: "subir", desde: 60, peso: 62.5 });
  });

  it("con poco peso sube de a 1 kg", () => {
    expect(sugerirCarga(plan, series(10, [12, 12], 8))).toMatchObject({ accion: "subir", peso: 11 });
  });

  it("respeta la unidad del plan", () => {
    expect(sugerirCarga({ ...plan, unidad: "lb" }, series(135, [12, 12], 8))).toMatchObject({ accion: "subir", peso: 140 });
  });

  it("sin datos útiles no sugiere", () => {
    expect(sugerirCarga(plan, [])).toMatchObject({ accion: "sin_datos" });
    expect(sugerirCarga(plan, series(0, [12]))).toMatchObject({ accion: "sin_datos" });
    expect(sugerirCarga({ ...plan, repeticiones: "AMRAP" }, series(60, [12]))).toMatchObject({ accion: "sin_datos" });
  });
});
