import { z } from "zod";
import { espaciosSimples } from "@/lib/formato";

/** Días de la semana como los guarda la base (ISO: 1 = lunes, 7 = domingo). */
export const DIAS_SEMANA: { valor: number; nombre: string }[] = [
  { valor: 1, nombre: "Lunes" },
  { valor: 2, nombre: "Martes" },
  { valor: 3, nombre: "Miércoles" },
  { valor: 4, nombre: "Jueves" },
  { valor: 5, nombre: "Viernes" },
  { valor: 6, nombre: "Sábado" },
  { valor: 7, nombre: "Domingo" },
];

export const DURACIONES = [30, 45, 60, 90] as const;

/** "06:00" o "06:00:00" → minutos desde la medianoche. */
export function minutosDe(hora: string) {
  const [h, m] = hora.split(":").map(Number);
  return h * 60 + m;
}

/** "06:00:00" → "6:00 a. m." */
export function horaLegible(hora: string) {
  const total = minutosDe(hora);
  const h = Math.floor(total / 60) % 24;
  const m = total % 60;
  const sufijo = h < 12 ? "a. m." : "p. m.";
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${sufijo}`;
}

/** Cuántos turnos completos caben en una franja. */
export function turnosEnFranja(desde: string, hasta: string, duracion: number) {
  return Math.max(
    0,
    Math.floor((minutosDe(hasta) - minutosDe(desde)) / duracion),
  );
}

const horaValida = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Elige una hora");

export const esquemaHorario = z
  .object({
    dia_semana: z.coerce
      .number()
      .int()
      .min(1, "Elige un día")
      .max(7, "Elige un día"),
    desde: horaValida,
    hasta: horaValida,
    duracion_minutos: z.coerce
      .number()
      .refine(
        (n) => (DURACIONES as readonly number[]).includes(n),
        "Elige la duración del turno",
      ),
  })
  .refine((v) => minutosDe(v.hasta) > minutosDe(v.desde), {
    path: ["hasta"],
    message: "Debe ser después de la hora de inicio",
  })
  .refine((v) => turnosEnFranja(v.desde, v.hasta, v.duracion_minutos) >= 1, {
    path: ["hasta"],
    message: "No cabe ni un turno completo en esa franja",
  });

/** Fecha local ("AAAA-MM-DD") de un instante en una zona horaria. */
export function diaEn(valor: string, zona: string) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: zona,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(valor));
}

/** "6:00 a. m." de un instante en una zona horaria. */
export function horaEn(valor: string, zona: string) {
  return espaciosSimples(
    new Intl.DateTimeFormat("es-CO", {
      hour: "numeric",
      minute: "2-digit",
      timeZone: zona,
    }).format(new Date(valor)),
  );
}

/** "lunes 21 dic" de un instante en una zona horaria. */
export function diaLegible(valor: string, zona: string) {
  return espaciosSimples(
    new Intl.DateTimeFormat("es-CO", {
      weekday: "long",
      day: "numeric",
      month: "short",
      timeZone: zona,
    })
      .format(new Date(valor))
      .replace(".", "")
      .replace(",", ""),
  );
}

/** Agrupa los turnos por día local, en orden. */
export function agruparPorDia<T extends { inicia_en: string }>(
  turnos: T[],
  zona: string,
) {
  const grupos = new Map<string, T[]>();
  for (const t of [...turnos].sort((a, b) =>
    a.inicia_en.localeCompare(b.inicia_en),
  )) {
    const dia = diaEn(t.inicia_en, zona);
    grupos.set(dia, [...(grupos.get(dia) ?? []), t]);
  }
  return [...grupos].map(([dia, lista]) => ({
    dia,
    etiqueta: diaLegible(lista[0].inicia_en, zona),
    turnos: lista,
  }));
}
