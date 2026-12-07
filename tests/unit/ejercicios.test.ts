import { describe, expect, it } from "vitest";
import { atajoActivo, contarPorEquipo, leerEquipo, sePuedeHacer, slugsDeAtajo, ATAJOS_EQUIPO } from "@/lib/ejercicios/equipamiento";
import { rankearEjercicios, type Rol } from "@/lib/ejercicios/ranking";

describe("rankearEjercicios", () => {
  const ejercicios = [
    { id: "press", nombre: "Press banca", dificultad: "intermedio" },
    { id: "flexion", nombre: "Flexiones", dificultad: "principiante" },
    { id: "aperturas", nombre: "Aperturas", dificultad: "principiante" },
    { id: "fondos", nombre: "Fondos", dificultad: "avanzado" },
    { id: "sentadilla", nombre: "Sentadilla", dificultad: "intermedio" },
  ];
  const r = (ejercicioId: string, slug: string, rol: Rol) => ({ ejercicioId, slug, rol });
  const relaciones = [
    r("press", "pectoral_esternal", "principal"),
    r("press", "triceps_braquial", "secundario"),
    r("flexion", "pectoral_esternal", "principal"),
    r("flexion", "triceps_braquial", "secundario"),
    r("aperturas", "pectoral_esternal", "principal"),
    r("fondos", "triceps_braquial", "principal"),
    r("fondos", "pectoral_esternal", "secundario"),
    r("sentadilla", "cuadriceps", "principal"),
  ];

  it("ordena por puntaje, luego dificultad y nombre; excluye lo que no coincide", () => {
    const s = rankearEjercicios(ejercicios, relaciones, ["pectoral_esternal", "triceps_braquial"]);
    // press y flexiones: 3 + 1,5; fondos: 3 + 1,5 pero avanzado; aperturas: 3.
    expect(s.map((x) => x.ejercicio.id)).toEqual(["flexion", "press", "fondos", "aperturas"]);
    expect(s[0].puntaje).toBe(4.5);
    expect(s.map((x) => x.relevancia)).toEqual([5, 5, 5, 3]);
    expect(s[0].coincidencias[0].rol).toBe("principal");
  });

  it("sin músculos elegidos no sugiere nada", () => {
    expect(rankearEjercicios(ejercicios, relaciones, [])).toEqual([]);
  });

  it("la relevancia nunca baja de 1", () => {
    const s = rankearEjercicios(
      ejercicios,
      [r("press", "a", "principal"), r("press", "b", "principal"), r("press", "c", "principal"), r("fondos", "a", "estabilizador")],
      ["a", "b", "c"],
    );
    expect(s.at(-1)?.relevancia).toBe(1);
  });
});

describe("equipamiento", () => {
  const validos = new Set(["peso_corporal", "mancuernas", "barra", "banda_elastica"]);

  it("leerEquipo filtra desconocidos y repetidos", () => {
    expect(leerEquipo("mancuernas,barra,mancuernas,cohete", validos)).toEqual(["mancuernas", "barra"]);
    expect(leerEquipo(undefined, validos)).toEqual([]);
    expect(leerEquipo(["barra"], validos)).toEqual([]);
  });

  it("sePuedeHacer: el peso corporal siempre está disponible", () => {
    const tengo = new Set(["mancuernas"]);
    expect(sePuedeHacer(["peso_corporal"], tengo)).toBe(true);
    expect(sePuedeHacer(["mancuernas", "peso_corporal"], tengo)).toBe(true);
    expect(sePuedeHacer(["barra"], tengo)).toBe(false);
    expect(sePuedeHacer(undefined, tengo)).toBe(true);
    expect(sePuedeHacer(["barra"], new Set())).toBe(true);
  });

  it("contarPorEquipo cuenta lo que aporta cada material", () => {
    const equipoDe = new Map([
      ["a", ["mancuernas"]],
      ["b", ["barra"]],
      ["c", ["barra", "mancuernas"]],
      ["d", ["peso_corporal"]],
    ]);
    const cuenta = contarPorEquipo([{ id: "a" }, { id: "b" }, { id: "c" }, { id: "d" }], equipoDe, ["mancuernas"], ["barra", "mancuernas"]);
    expect(cuenta.get("barra")).toBe(2); // b y c
    expect(cuenta.get("mancuernas")).toBe(1); // a (c necesita barra)
  });

  it("atajos: solo con los slugs que existen", () => {
    const existentes = new Set(["peso_corporal", "mancuernas"]);
    const enCasa = ATAJOS_EQUIPO.find((a) => a.clave === "en-casa")!;
    expect(slugsDeAtajo(enCasa, existentes)).toEqual(["peso_corporal", "mancuernas"]);
    expect(atajoActivo(["mancuernas", "peso_corporal"], existentes)?.clave).toBe("en-casa");
    expect(atajoActivo(["peso_corporal"], existentes)?.clave).toBe("sin-material");
    expect(atajoActivo([], existentes)).toBeUndefined();
  });
});
