import { describe, expect, it } from "vitest";
import {
  ESTRUCTURAS,
  NOMBRES_DIA,
  TIPOS_BLOQUE,
  bloqueParaEjercicio,
  esPorRondas,
  letraBloque,
  minutosEstimados,
  minutosPorBloque,
  musculosSugeridos,
  prescripcionInicial,
  seriesDe,
} from "@/lib/entrenamiento/prescripcion";
import { aKg, unoRM } from "@/lib/entrenamiento/sesiones";

describe("prescripcionInicial", () => {
  it("usa el objetivo para ejercicios de fuerza", () => {
    expect(prescripcionInicial("fuerza", "hipertrofia")).toEqual({ series: 3, repeticiones: "8-12", descanso_segundos: 90, rir: 2 });
    expect(prescripcionInicial("fuerza", "fuerza")).toMatchObject({ series: 4, repeticiones: "4-6", descanso_segundos: 180 });
  });

  it("el tipo de ejercicio manda sobre el objetivo (cardio, estiramiento…)", () => {
    expect(prescripcionInicial("cardio", "hipertrofia")).toEqual({ series: 1, repeticiones: "10 min", descanso_segundos: null, rir: null });
    expect(prescripcionInicial("estiramiento", "fuerza").rir).toBeNull();
  });

  it("sin objetivo o con uno desconocido usa la prescripción general", () => {
    const general = { series: 3, repeticiones: "10-12", descanso_segundos: 75, rir: 3 };
    expect(prescripcionInicial("fuerza", null)).toEqual(general);
    expect(prescripcionInicial("fuerza", "salud_general")).toEqual(general);
    expect(prescripcionInicial("otro", "inventado")).toEqual(general);
  });
});

describe("bloques", () => {
  it("bloqueParaEjercicio", () => {
    expect(bloqueParaEjercicio("activacion")).toBe("calentamiento");
    expect(bloqueParaEjercicio("calentamiento")).toBe("calentamiento");
    expect(bloqueParaEjercicio("estiramiento")).toBe("enfriamiento");
    expect(bloqueParaEjercicio("movilidad")).toBe("movilidad");
    expect(bloqueParaEjercicio("cardio")).toBe("cardio");
    expect(bloqueParaEjercicio("fuerza")).toBe("fuerza");
    expect(TIPOS_BLOQUE).toContain(bloqueParaEjercicio("otro"));
  });

  it("superseries y circuitos van por rondas", () => {
    expect(esPorRondas("superserie")).toBe(true);
    expect(esPorRondas("circuito")).toBe(true);
    expect(esPorRondas("fuerza")).toBe(false);
    expect(seriesDe({ tipo: "superserie", rondas: 4 }, { series: 2 })).toBe(4);
    expect(seriesDe({ tipo: "fuerza", rondas: 4 }, { series: 2 })).toBe(2);
    expect(seriesDe({ tipo: "fuerza", rondas: null }, { series: null })).toBe(1);
    expect(seriesDe({ tipo: "circuito", rondas: null }, { series: 5 })).toBe(1);
  });

  it("letraBloque: A…Z y luego AA, AB…", () => {
    expect([0, 1, 25].map(letraBloque)).toEqual(["A", "B", "Z"]);
    expect([26, 27, 51, 52].map(letraBloque)).toEqual(["AA", "AB", "AZ", "BA"]);
  });
});

describe("minutosEstimados", () => {
  const ej = (series: number | null, repeticiones: string | null, descanso: number | null) => ({
    series,
    repeticiones,
    descanso_segundos: descanso,
  });

  it("series rectas: trabajo + descansos entre series + 30 s de transición", () => {
    // 3 × (10 reps × 3 s) + 2 × 90 s + 30 s = 90 + 180 + 30 = 300 s
    expect(minutosEstimados([{ tipo: "fuerza", rondas: null, descanso_segundos: null, ejercicios: [ej(3, "8-12", 90)] }])).toBe(5);
  });

  it("entiende tiempos ('30 s', '5 min', '1,5 min') y AMRAP", () => {
    // 2 × 30 s + 1 × 15 + 30 = 105 s → 2 min
    expect(minutosEstimados([{ tipo: "movilidad", rondas: null, descanso_segundos: null, ejercicios: [ej(2, "30 s", 15)] }])).toBe(2);
    // 1 × 300 + 30 = 330 s → 6 min (redondeo de 5,5)
    expect(minutosEstimados([{ tipo: "cardio", rondas: null, descanso_segundos: null, ejercicios: [ej(1, "5 min", null)] }])).toBe(6);
    // 1 × 90 + 30 = 120 s
    expect(minutosEstimados([{ tipo: "cardio", rondas: null, descanso_segundos: null, ejercicios: [ej(1, "1,5 min", null)] }])).toBe(2);
    // AMRAP = 40 s: 3 × 40 + 2 × 60 + 30 = 270 s → 5 min (4,5 redondea a 5)
    expect(minutosEstimados([{ tipo: "fuerza", rondas: null, descanso_segundos: null, ejercicios: [ej(3, "AMRAP", 60)] }])).toBe(5);
  });

  it("superseries: rondas × vuelta + descanso entre rondas", () => {
    // vuelta = (10×3 + 15) + (12×3 + 15) = 45 + 51 = 96; 3 × 96 + 2 × 120 + 2 × 30 = 288 + 240 + 60 = 588 s → 10 min
    const bloque = { tipo: "superserie", rondas: 3, descanso_segundos: 120, ejercicios: [ej(null, "10", 999), ej(null, "12", 999)] };
    expect(minutosEstimados([bloque])).toBe(10);
    expect(minutosPorBloque([bloque, bloque])).toEqual([10, 10]);
    expect(minutosEstimados([bloque, bloque])).toBe(20);
  });

  it("un día vacío dura 0", () => {
    expect(minutosEstimados([])).toBe(0);
  });
});

describe("ayudas para empezar", () => {
  it("musculosSugeridos por el nombre del día", () => {
    expect(musculosSugeridos("Empuje")).toContain("triceps_braquial");
    expect(musculosSugeridos("Tirón")).toContain("dorsal_ancho");
    expect(musculosSugeridos("PIERNA B")).toContain("cuadriceps");
    expect(musculosSugeridos("Día 1")).toEqual([]);
  });

  it("todas las estructuras tienen tantos días como días de la semana", () => {
    for (const e of ESTRUCTURAS) {
      expect(e.semana).toHaveLength(e.dias.length);
      expect(e.semana.every((d) => d >= 0 && d <= 6)).toBe(true);
    }
    expect(NOMBRES_DIA.every((n) => musculosSugeridos(n).length > 0)).toBe(true);
  });
});

describe("1RM y unidades", () => {
  it("unoRM (Epley) solo entre 1 y 12 repeticiones", () => {
    expect(unoRM(100, 1)).toBe(100);
    expect(unoRM(100, 10)).toBeCloseTo(133.33, 2);
    expect(unoRM(100, 12)).toBeCloseTo(140, 5);
    expect(unoRM(100, 0)).toBeNull();
    expect(unoRM(100, 13)).toBeNull();
  });

  it("aKg convierte libras", () => {
    expect(aKg(100, "kg")).toBe(100);
    expect(aKg(100, "lb")).toBeCloseTo(45.359237, 6);
  });
});
