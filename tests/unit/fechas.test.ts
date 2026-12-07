import { afterEach, describe, expect, it, vi } from "vitest";
import {
  aInstante,
  diasDeSemana,
  etiquetaDia,
  etiquetaDiaLarga,
  etiquetaSemana,
  fechaOHoy,
  hoyLocal,
  inicioSemana,
  partesLocales,
  sumarDias,
} from "@/lib/calendario";
import { edad, espaciosSimples, fechaCorta, fechaSinAnio, hora, iniciales, numero } from "@/lib/formato";

afterEach(() => {
  vi.useRealTimers();
});

describe("calendario (Bogotá, -05:00 sin horario de verano)", () => {
  it("sumarDias cruza meses y años", () => {
    expect(sumarDias("2026-12-31", 1)).toBe("2027-01-01");
    expect(sumarDias("2026-03-01", -1)).toBe("2026-02-28");
    expect(sumarDias("2028-02-28", 1)).toBe("2028-02-29");
  });

  it("inicioSemana devuelve el lunes", () => {
    expect(inicioSemana("2026-12-06")).toBe("2026-11-30"); // domingo
    expect(inicioSemana("2026-11-30")).toBe("2026-11-30"); // lunes
    expect(inicioSemana("2026-12-02")).toBe("2026-11-30"); // miércoles
    expect(diasDeSemana("2026-11-30")).toEqual([
      "2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05", "2026-12-06",
    ]);
  });

  it("aInstante y partesLocales son inversos", () => {
    const instante = aInstante("2026-10-08", "07:30");
    expect(instante).toBe("2026-10-08T07:30:00-05:00");
    expect(partesLocales(instante)).toEqual({ fecha: "2026-10-08", minutos: 7 * 60 + 30 });
  });

  it("partesLocales: las 2 a. m. UTC todavía son el día anterior en Bogotá", () => {
    expect(partesLocales("2026-10-09T02:00:00Z")).toEqual({ fecha: "2026-10-08", minutos: 21 * 60 });
  });

  it("hoyLocal y fechaOHoy usan el día de Bogotá", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-07T03:00:00Z")); // 6 dic, 22:00 en Bogotá
    expect(hoyLocal()).toBe("2026-12-06");
    expect(fechaOHoy("2026-01-15")).toBe("2026-01-15");
    expect(fechaOHoy("2026-13-45")).toBe("2026-12-06");
    expect(fechaOHoy("ayer")).toBe("2026-12-06");
    expect(fechaOHoy(undefined)).toBe("2026-12-06");
  });

  it("etiquetas de día y semana en español", () => {
    expect(etiquetaDia("2026-10-05")).toBe("lun 5");
    expect(etiquetaDiaLarga("2026-10-05")).toBe("Lunes, 5 de octubre");
    expect(etiquetaSemana("2026-10-05")).toMatch(/^5 – 11 (de )?oct (de )?2026$/);
    expect(etiquetaSemana("2026-09-28")).toMatch(/^28 (de )?sept? – 4 (de )?oct (de )?2026$/);
  });
});

describe("formato", () => {
  it("espaciosSimples iguala los espacios de Intl entre Node y el navegador", () => {
    const raros = `3:45${String.fromCharCode(0x202f)}p.${String.fromCharCode(0x00a0)}m.`;
    expect(espaciosSimples(raros)).toBe("3:45 p. m.");
  });

  // Según la versión de ICU, es-CO da "8 oct 2026" o "8 de oct de 2026": se aceptan ambas.
  it("fechaCorta: fechas de calendario sin desfase y valores vacíos", () => {
    expect(fechaCorta("2026-10-08")).toMatch(/^8 (de )?oct (de )?2026$/);
    expect(fechaCorta("2026-01-01")).toMatch(/^1 (de )?ene (de )?2026$/);
    expect(fechaCorta(null)).toBe("—");
    expect(fechaCorta("")).toBe("—");
    expect(fechaSinAnio("2026-10-08")).toMatch(/^8 (de )?oct$/);
  });

  it("fechaCorta de un instante usa el día de Bogotá", () => {
    expect(fechaCorta("2026-10-09T02:00:00Z")).toMatch(/^8 (de )?oct (de )?2026$/);
  });

  // Regresión (corregido el 2026-12-06): una fecha sin hora se lee como mediodía en la zona del
  // equipo que la formatea (new Date("YYYY-MM-DDT12:00:00")), no en Bogotá. En una zona UTC+8 o más
  // (un navegador en Asia u Oceanía) "2026-10-08" se muestra como 7 oct.
  it("fechaCorta de una fecha sin hora no depende de la zona del equipo", () => {
    const zona = process.env.TZ;
    process.env.TZ = "Asia/Tokyo";
    try {
      expect(fechaCorta("2026-10-08")).toMatch(/^8 /);
    } finally {
      process.env.TZ = zona;
    }
  });

  it("hora en formato de 12 horas", () => {
    expect(hora("2026-10-08T20:45:00Z")).toBe("3:45 p. m.");
  });

  it("edad cuenta el cumpleaños según el día de Bogotá", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-07T03:00:00Z")); // 6 dic en Bogotá, ya 7 en UTC
    expect(edad("2000-12-06")).toBe(26);
    expect(edad("2000-12-07")).toBe(25);
    expect(edad("2000-01-01T00:00:00Z")).toBe(26);
    expect(edad(null)).toBeNull();
    expect(edad("basura")).toBeNull();
  });

  it("numero e iniciales", () => {
    expect(numero(null)).toBe("—");
    expect(numero(72.456)).toBe("72,5");
    expect(numero(72.456, 2)).toBe("72,46");
    expect(iniciales(" ana ", " ruiz")).toBe("AR");
  });
});
