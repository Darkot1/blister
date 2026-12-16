import { describe, expect, it } from "vitest";
import {
  agruparPorDia,
  esquemaHorario,
  horaEn,
  horaLegible,
  turnosEnFranja,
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
