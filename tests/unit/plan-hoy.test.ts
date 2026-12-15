import { describe, expect, it } from "vitest";
import { descanso, esTokenAcceso, prescripcion, videoSeguro } from "@/lib/alumno/plan-hoy";

const base = { series: null, repeticiones: null, peso: null, unidad_peso: "kg" as const, rir: null, rpe: null, tempo: null, descanso_segundos: null };

describe("prescripcion", () => {
  it("arma series, repeticiones, carga y descanso", () => {
    expect(prescripcion({ ...base, series: 4, repeticiones: "8", peso: 60, rir: 2, descanso_segundos: 90 })).toBe(
      "4 × 8 · 60 kg · RIR 2 · descanso 1 min 30 s",
    );
  });
  it("sin series muestra solo las repeticiones", () => {
    expect(prescripcion({ ...base, repeticiones: "30 s" })).toBe("30 s");
  });
  it("con series y sin repeticiones lo marca", () => {
    expect(prescripcion({ ...base, series: 3 })).toBe("3 × ?");
  });
  it("usa coma decimal y la unidad del plan", () => {
    expect(prescripcion({ ...base, peso: 22.5, unidad_peso: "lb", rpe: 7.5 })).toBe("22,5 lb · RPE 7,5");
  });
  it("vacío si no hay nada", () => {
    expect(prescripcion(base)).toBe("");
  });
});

describe("descanso", () => {
  it.each([
    [null, null],
    [45, "45 s"],
    [60, "1 min"],
    [150, "2 min 30 s"],
  ])("%s → %s", (s, texto) => expect(descanso(s)).toBe(texto));
});

describe("videoSeguro", () => {
  it("acepta https", () => expect(videoSeguro("https://youtu.be/abc")).toBe("https://youtu.be/abc"));
  it("rechaza http, javascript y basura", () => {
    expect(videoSeguro("http://youtu.be/abc")).toBeNull();
    expect(videoSeguro("javascript:alert(1)")).toBeNull();
    expect(videoSeguro("no es una url")).toBeNull();
    expect(videoSeguro(null)).toBeNull();
  });
});

describe("esTokenAcceso", () => {
  it("solo 48 hex en minúscula", () => {
    expect(esTokenAcceso("a".repeat(48))).toBe(true);
    expect(esTokenAcceso("A".repeat(48))).toBe(false);
    expect(esTokenAcceso("a".repeat(47))).toBe(false);
    expect(esTokenAcceso(undefined)).toBe(false);
  });
});
