import { describe, expect, it } from "vitest";
import {
  agruparPorDia,
  celdasDeFranjas,
  claveCelda,
  duracionMasUsada,
  esquemaHorario,
  esquemaHorarioSemana,
  franjasDeCeldas,
  hayBordesSueltos,
  iniciosDeTurno,
  pasoPara,
  horaEn,
  horaLegible,
  turnosEnFranja,
  alternarTurno,
  dividirCeldas,
} from "@/lib/reservas";

describe("reservas", () => {
  it("cuenta solo turnos completos", () => {
    expect(turnosEnFranja("06:00", "08:30", 60)).toBe(2);
    expect(turnosEnFranja("06:00", "06:30", 60)).toBe(0);
    expect(turnosEnFranja("06:00:00", "07:30:00", 45)).toBe(2);
  });

  it("muestra la hora en 12 horas", () => {
    expect(horaLegible("06:00:00")).toBe("6:00 a. m.");
    expect(horaLegible("12:30")).toBe("12:30 p. m.");
    expect(horaLegible("00:15")).toBe("12:15 a. m.");
  });

  it("valida la franja", () => {
    expect(
      esquemaHorario.safeParse({
        dia_semana: "1",
        desde: "06:00",
        hasta: "08:00",
        duracion_minutos: "60",
      }).success,
    ).toBe(true);
    expect(
      esquemaHorario.safeParse({
        dia_semana: "1",
        desde: "08:00",
        hasta: "06:00",
        duracion_minutos: "60",
      }).success,
    ).toBe(false);
    expect(
      esquemaHorario.safeParse({
        dia_semana: "1",
        desde: "06:00",
        hasta: "06:30",
        duracion_minutos: "60",
      }).success,
    ).toBe(false);
    expect(
      esquemaHorario.safeParse({
        dia_semana: "8",
        desde: "06:00",
        hasta: "08:00",
        duracion_minutos: "60",
      }).success,
    ).toBe(false);
    expect(
      esquemaHorario.safeParse({
        dia_semana: "1",
        desde: "06:00",
        hasta: "08:00",
        duracion_minutos: "50",
      }).success,
    ).toBe(false);
  });

  it("agrupa por día en la zona del espacio", () => {
    // 11:30 p. m. en Bogotá ya es el día siguiente en UTC.
    const turnos = [
      { inicia_en: "2026-12-22T04:30:00Z" },
      { inicia_en: "2026-12-21T11:00:00Z" },
    ];
    const grupos = agruparPorDia(turnos, "America/Bogota");
    expect(grupos).toHaveLength(1);
    expect(grupos[0].dia).toBe("2026-12-21");
    expect(
      grupos[0].turnos.map((t) => horaEn(t.inicia_en, "America/Bogota")),
    ).toEqual(["6:00 a. m.", "11:30 p. m."]);
  });
});

describe("grilla del horario", () => {
  const franjas = [
    { dia_semana: 1, desde: "06:00:00", hasta: "10:00:00" },
    { dia_semana: 1, desde: "17:00:00", hasta: "18:30:00" },
    { dia_semana: 3, desde: "06:00:00", hasta: "07:00:00" },
  ];

  it("ida y vuelta entre franjas y celdas", () => {
    const celdas = celdasDeFranjas(franjas, 30);
    expect(celdas.size).toBe(8 + 3 + 2);
    expect(franjasDeCeldas(celdas, 30)).toEqual([
      { dia_semana: 1, desde: "06:00", hasta: "10:00" },
      { dia_semana: 1, desde: "17:00", hasta: "18:30" },
      { dia_semana: 3, desde: "06:00", hasta: "07:00" },
    ]);
  });

  it("une celdas seguidas aunque se marquen en desorden", () => {
    const celdas = [claveCelda(2, 420), claveCelda(2, 360), claveCelda(2, 390), claveCelda(2, 480)];
    expect(franjasDeCeldas(celdas, 30)).toEqual([
      { dia_semana: 2, desde: "06:00", hasta: "07:30" },
      { dia_semana: 2, desde: "08:00", hasta: "08:30" },
    ]);
  });

  it("usa celdas de 15 minutos si una franja no cae en la media hora", () => {
    expect(pasoPara(franjas)).toBe(30);
    expect(pasoPara([{ dia_semana: 1, desde: "06:15", hasta: "07:15" }])).toBe(15);
  });

  it("ajusta hacia adentro los bordes que no caen en la celda", () => {
    const sueltas = [{ dia_semana: 1, desde: "06:10", hasta: "07:20" }];
    expect(pasoPara(sueltas)).toBe(15);
    expect(hayBordesSueltos(sueltas, 15)).toBe(true);
    expect(franjasDeCeldas(celdasDeFranjas(sueltas, 15), 15)).toEqual([
      { dia_semana: 1, desde: "06:15", hasta: "07:15" },
    ]);
    expect(hayBordesSueltos(franjas, 30)).toBe(false);
  });

  it("elige la duración más usada", () => {
    expect(duracionMasUsada([])).toBe(60);
    expect(duracionMasUsada([{ duracion_minutos: 45 }, { duracion_minutos: 45 }, { duracion_minutos: 60 }])).toBe(45);
  });

  it("muestra dónde empieza cada turno", () => {
    expect(iniciosDeTurno("06:00", "10:00", 60)).toEqual([360, 420, 480, 540]);
    expect(iniciosDeTurno("06:00", "07:30", 45)).toEqual([360, 405]);
    expect(iniciosDeTurno("06:00", "06:30", 60)).toEqual([]);
  });

  it("valida el horario de la semana", () => {
    const ok = esquemaHorarioSemana.safeParse({
      duracion_minutos: 60,
      franjas: [{ dia_semana: 1, desde: "06:00", hasta: "10:00" }],
    });
    expect(ok.success).toBe(true);
    const corta = esquemaHorarioSemana.safeParse({
      duracion_minutos: 60,
      franjas: [{ dia_semana: 1, desde: "06:00", hasta: "06:30" }],
    });
    expect(corta.success).toBe(false);
    expect(esquemaHorarioSemana.safeParse({ duracion_minutos: 50, franjas: [] }).success).toBe(false);
  });
});

describe("un toque abre o quita un turno completo", () => {
  const ventana = { paso: 30, duracion: 60, desde: 5 * 60, hasta: 23 * 60 };
  const lista = (c: Set<string>) => [...c].sort();

  it("en una hora libre marca un turno entero, no media hora", () => {
    expect(lista(alternarTurno(new Set(), 1, 6 * 60, ventana))).toEqual(["1-360", "1-390"]);
  });

  it("al final del día completa hacia atrás para que quepa el turno", () => {
    expect(lista(alternarTurno(new Set(), 2, 22 * 60 + 30, ventana))).toEqual(["2-1320", "2-1350"]);
  });

  it("junto a horas abiertas completa hacia el otro lado", () => {
    const abiertas = new Set(["3-420", "3-450"]);
    expect(lista(alternarTurno(abiertas, 3, 6 * 60 + 30, ventana))).toEqual(["3-360", "3-390", "3-420", "3-450"]);
  });

  it("en un hueco más corto que un turno no cambia nada", () => {
    const conHueco = new Set(["1-360", "1-390", "1-450", "1-480"]);
    expect(lista(alternarTurno(conHueco, 1, 7 * 60, ventana))).toEqual(lista(conHueco));
  });

  it("en una hora abierta quita solo el turno que la contiene", () => {
    const tres = new Set(["1-360", "1-390", "1-420", "1-450", "1-480", "1-510"]);
    expect(lista(alternarTurno(tres, 1, 7 * 60 + 30, ventana))).toEqual(["1-360", "1-390", "1-480", "1-510"]);
  });

  it("en el sobrante del final quita solo el sobrante", () => {
    const conSobra = new Set(["1-360", "1-390", "1-420"]);
    expect(lista(alternarTurno(conSobra, 1, 7 * 60, ventana))).toEqual(["1-360", "1-390"]);
  });

  it("con turnos de 45 minutos y celdas de 15 marca tres celdas", () => {
    const fino = { ...ventana, paso: 15, duracion: 45 };
    expect(alternarTurno(new Set(), 4, 6 * 60, fino).size).toBe(3);
  });

  it("partir celdas de 30 en 15 conserva las mismas horas", () => {
    const partidas = dividirCeldas(["1-360", "1-390"], 30, 15);
    expect(lista(partidas)).toEqual(["1-360", "1-375", "1-390", "1-405"]);
    expect(franjasDeCeldas(partidas, 15)).toEqual(franjasDeCeldas(["1-360", "1-390"], 30));
  });
});
