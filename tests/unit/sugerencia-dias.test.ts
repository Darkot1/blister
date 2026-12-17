import { describe, expect, it } from "vitest";
import { diasSugeridos } from "@/lib/entrenamiento/sugerencia-dias";
import type { PlanActivo } from "@/lib/entrenamiento/planes";

const dias = [1, 2, 3].map((orden) => ({ id: `d${orden}`, orden, nombre: `Día ${orden}` }));
const plan = (siguienteDiaId: string | null = "d1"): PlanActivo => ({ id: "p1", nombre: "Plan", fechaInicio: "2026-12-01", dias, siguienteDiaId });

const cita = (id: string, dia: number, extra: Partial<Parameters<typeof diasSugeridos>[0][number]> = {}) => ({
  id,
  alumnoId: "a1",
  tipo: "entrenamiento",
  estado: "programada",
  iniciaEn: `2026-12-${String(14 + dia).padStart(2, "0")}T11:00:00Z`,
  rutina: null,
  ...extra,
});

describe("diasSugeridos", () => {
  it("reparte los días del plan entre las citas sin día, en orden", () => {
    const r = diasSugeridos([cita("c3", 4), cita("c1", 0), cita("c2", 2)], new Map([["a1", plan()]]));
    expect([r.get("c1"), r.get("c2"), r.get("c3")]).toEqual(["d1", "d2", "d3"]);
  });

  it("empieza por el día que le toca y vuelve al primero al terminar", () => {
    const r = diasSugeridos([cita("c1", 0), cita("c2", 2)], new Map([["a1", plan("d3")]]));
    expect([r.get("c1"), r.get("c2")]).toEqual(["d3", "d1"]);
  });

  it("sigue después de una cita que ya tiene día", () => {
    const r = diasSugeridos(
      [cita("c1", 0, { rutina: { planId: "p1", orden: 2 } }), cita("c2", 2)],
      new Map([["a1", plan()]]),
    );
    expect(r.has("c1")).toBe(false);
    expect(r.get("c2")).toBe("d3");
  });

  it("las citas sin día antes de una con día terminan justo antes de ese día", () => {
    // El "le toca" del plan ya cuenta la cita del miércoles (Día 2), así que diría Día 3.
    const r = diasSugeridos(
      [cita("c1", 0), cita("c2", 2, { rutina: { planId: "p1", orden: 2 } }), cita("c3", 4)],
      new Map([["a1", plan("d3")]]),
    );
    expect([r.get("c1"), r.get("c3")]).toEqual(["d1", "d3"]);
  });

  it("no cuenta las canceladas ni las que no son de entrenamiento", () => {
    const r = diasSugeridos(
      [cita("c1", 0, { estado: "cancelada" }), cita("c2", 1, { tipo: "valoracion" }), cita("c3", 2)],
      new Map([["a1", plan()]]),
    );
    expect(r.has("c1")).toBe(false);
    expect(r.has("c2")).toBe(false);
    expect(r.get("c3")).toBe("d1");
  });

  it("sin plan no sugiere nada", () => {
    expect(diasSugeridos([cita("c1", 0)], new Map()).size).toBe(0);
  });
});
