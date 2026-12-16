import { z } from "zod";

export const MONEDAS = [
  "COP",
  "USD",
  "MXN",
  "EUR",
  "PEN",
  "CLP",
  "ARS",
] as const;
export const METODOS_PAGO = [
  "efectivo",
  "transferencia",
  "tarjeta",
  "otro",
] as const;
export type MetodoPago = (typeof METODOS_PAGO)[number];

export const ETIQUETA_METODO: Record<MetodoPago, string> = {
  efectivo: "Efectivo",
  transferencia: "Transferencia",
  tarjeta: "Tarjeta",
  otro: "Otro",
};

/** "$120.000 COP". Sin decimales si el monto es entero. */
export function montoTexto(monto: number, moneda: string) {
  const entero = Number.isInteger(monto);
  return `$${new Intl.NumberFormat("es-CO", { minimumFractionDigits: entero ? 0 : 2, maximumFractionDigits: 2 }).format(monto)} ${moneda}`;
}

/** Días que faltan para el vencimiento (negativo si ya pasó), contando fechas YYYY-MM-DD. */
export function diasParaVencer(venceEl: string, hoy: string) {
  return Math.round(
    (Date.parse(`${venceEl}T00:00:00Z`) - Date.parse(`${hoy}T00:00:00Z`)) /
      86_400_000,
  );
}

/** "Vence hoy", "Vence mañana", "Vence en 5 días", "Venció hace 2 días". */
export function textoVencimiento(venceEl: string, hoy: string) {
  const dias = diasParaVencer(venceEl, hoy);
  if (dias === 0) return "Vence hoy";
  if (dias === 1) return "Vence mañana";
  if (dias > 1) return `Vence en ${dias} días`;
  if (dias === -1) return "Venció ayer";
  return `Venció hace ${-dias} días`;
}

/** El monto llega como texto del formulario: "120.000", "120000", "1,200,000" o "99,50". */
export function leerMonto(texto: string) {
  const limpio = texto.trim().replace(/[\s$]/g, "");
  if (!/^[\d.,]+$/.test(limpio)) return Number.NaN;
  // Con coma decimal (99,50 o 1.234,50): los puntos son de miles.
  if (/,\d{1,2}$/.test(limpio))
    return Number(limpio.replace(/\./g, "").replace(",", "."));
  // Separadores seguidos de tres cifras son de miles; lo demás, punto decimal.
  return Number(limpio.replace(/[.,](?=\d{3}(?:[.,]|$))/g, ""));
}

export const esquemaCuota = z.object({
  concepto: z
    .string()
    .trim()
    .min(1, "Escribe el concepto.")
    .max(80, "Máximo 80 caracteres."),
  monto: z
    .string()
    .transform(leerMonto)
    .pipe(
      z
        .number({ error: "Escribe el monto." })
        .positive("Escribe un monto mayor que cero.")
        .lt(1_000_000_000, "Ese monto es demasiado alto."),
    ),
  moneda: z.enum(MONEDAS, { error: "Elige la moneda." }),
  vence_el: z.iso.date({ error: "Elige la fecha de vencimiento." }),
  notas: z
    .string()
    .trim()
    .max(300, "Máximo 300 caracteres.")
    .transform((v) => v || null),
});
