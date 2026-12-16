import { describe, expect, it } from "vitest";
import {
  esquemaCuota,
  leerMonto,
  montoTexto,
  textoVencimiento,
} from "@/lib/cuotas";

describe("leerMonto", () => {
  it("entiende puntos de miles y coma decimal", () => {
    expect(leerMonto("120.000")).toBe(120000);
    expect(leerMonto("120000")).toBe(120000);
    expect(leerMonto("$ 1.234,50")).toBe(1234.5);
    expect(leerMonto("99,5")).toBe(99.5);
    expect(leerMonto("1,200,000")).toBe(1200000);
    expect(leerMonto("45.5")).toBe(45.5);
  });
  it("devuelve NaN si no es un número", () => {
    expect(leerMonto("abc")).toBeNaN();
    expect(leerMonto("")).toBeNaN();
  });
});

describe("montoTexto", () => {
  it("escribe el monto con su moneda", () => {
    expect(montoTexto(120000, "COP")).toBe("$120.000 COP");
    expect(montoTexto(45.5, "USD")).toBe("$45,50 USD");
  });
});

describe("textoVencimiento", () => {
  it("cuenta los días hasta el vencimiento", () => {
    expect(textoVencimiento("2026-12-16", "2026-12-16")).toBe("Vence hoy");
    expect(textoVencimiento("2026-12-17", "2026-12-16")).toBe("Vence mañana");
    expect(textoVencimiento("2027-01-02", "2026-12-16")).toBe(
      "Vence en 17 días",
    );
    expect(textoVencimiento("2026-12-15", "2026-12-16")).toBe("Venció ayer");
    expect(textoVencimiento("2026-12-01", "2026-12-16")).toBe(
      "Venció hace 15 días",
    );
  });
});

describe("esquemaCuota", () => {
  it("valida y convierte el formulario", () => {
    const r = esquemaCuota.safeParse({
      concepto: " Mensualidad ",
      monto: "120.000",
      moneda: "COP",
      vence_el: "2027-01-05",
      notas: "",
    });
    expect(r.success && r.data).toEqual({
      concepto: "Mensualidad",
      monto: 120000,
      moneda: "COP",
      vence_el: "2027-01-05",
      notas: null,
    });
  });
  it("rechaza montos vacíos o en cero", () => {
    expect(
      esquemaCuota.safeParse({
        concepto: "x",
        monto: "",
        moneda: "COP",
        vence_el: "2027-01-05",
        notas: "",
      }).success,
    ).toBe(false);
    expect(
      esquemaCuota.safeParse({
        concepto: "x",
        monto: "0",
        moneda: "COP",
        vence_el: "2027-01-05",
        notas: "",
      }).success,
    ).toBe(false);
  });
});
