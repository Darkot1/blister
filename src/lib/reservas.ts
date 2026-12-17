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

/* ------------------------------------------------------------------
   Grilla semanal del entrenador (Ajustes → Horario)
   El entrenador marca celdas de 30 minutos (15 si tenía franjas que no
   caen en la media hora); las celdas seguidas de un día forman una franja.
------------------------------------------------------------------ */

export type FranjaDia = { dia_semana: number; desde: string; hasta: string };

/** Minutos desde la medianoche → "06:00". */
export function textoHora(minutos: number) {
  return `${String(Math.floor(minutos / 60)).padStart(2, "0")}:${String(minutos % 60).padStart(2, "0")}`;
}

/** Clave de una celda: día ISO y minuto en que empieza. */
export function claveCelda(dia: number, minuto: number) {
  return `${dia}-${minuto}`;
}

function leerClave(clave: string) {
  const [dia, minuto] = clave.split("-").map(Number);
  return { dia, minuto };
}

/** Tamaño de celda que respeta las franjas guardadas: 30 minutos si todas caen en la media hora; si no, 15. */
export function pasoPara(franjas: FranjaDia[]) {
  const alineada = (h: string) => minutosDe(h) % 30 === 0;
  return franjas.every((f) => alineada(f.desde) && alineada(f.hasta)) ? 30 : 15;
}

/** La duración de turno más usada en las franjas guardadas (60 si no hay ninguna). */
export function duracionMasUsada(franjas: { duracion_minutos: number }[]) {
  const cuenta = new Map<number, number>();
  for (const f of franjas) cuenta.set(f.duracion_minutos, (cuenta.get(f.duracion_minutos) ?? 0) + 1);
  let mejor = 60;
  let veces = 0;
  for (const [duracion, n] of cuenta) {
    if (n > veces || (n === veces && duracion === 60)) {
      mejor = duracion;
      veces = n;
    }
  }
  return mejor;
}

/**
 * Franjas guardadas → celdas marcadas. Un borde que no cae en la celda se ajusta hacia adentro
 * (6:10 → 6:15): así nunca se abre una hora que el entrenador no abrió.
 */
export function celdasDeFranjas(franjas: FranjaDia[], paso: number) {
  const celdas = new Set<string>();
  for (const f of franjas) {
    const fin = minutosDe(f.hasta);
    for (let m = Math.ceil(minutosDe(f.desde) / paso) * paso; m + paso <= fin; m += paso) {
      celdas.add(claveCelda(f.dia_semana, m));
    }
  }
  return celdas;
}

/** Si alguna franja guardada tiene un borde que la grilla no puede mostrar tal cual. */
export function hayBordesSueltos(franjas: FranjaDia[], paso: number) {
  return franjas.some((f) => minutosDe(f.desde) % paso !== 0 || minutosDe(f.hasta) % paso !== 0);
}

/** Celdas marcadas → franjas: une las celdas seguidas de cada día, en orden. */
/** Pasa celdas de `de` minutos a celdas más finas de `a` minutos (30 → 15): cada una se parte sin perder horas. */
export function dividirCeldas(celdas: Iterable<string>, de: number, a: number) {
  const nuevas = new Set<string>();
  for (const c of celdas) {
    const [dia, minuto] = c.split("-").map(Number);
    for (let m = minuto; m < minuto + de; m += a) nuevas.add(claveCelda(dia, m));
  }
  return nuevas;
}

/**
 * Un toque en la grilla abre o quita un turno completo, no media hora suelta:
 *   * En una hora libre, marca `duracion` minutos desde ahí. Si choca con horas ya abiertas o con el final
 *     del día, completa hacia atrás para que igual quepa un turno entero. Si ni así cabe, no cambia nada.
 *   * En una hora abierta, quita el turno que la contiene (o el sobrante del final, si cae ahí).
 */
export function alternarTurno(
  celdas: Set<string>,
  dia: number,
  minuto: number,
  { paso, duracion, desde, hasta }: { paso: number; duracion: number; desde: number; hasta: number },
) {
  const siguiente = new Set(celdas);
  const abierta = (m: number) => celdas.has(claveCelda(dia, m));
  if (abierta(minuto)) {
    let ini = minuto;
    while (ini - paso >= desde && abierta(ini - paso)) ini -= paso;
    let fin = minuto + paso;
    while (fin < hasta && abierta(fin)) fin += paso;
    const inicioTurno = ini + Math.floor((minuto - ini) / duracion) * duracion;
    const finTurno = Math.min(inicioTurno + duracion, fin);
    for (let m = Math.floor(inicioTurno / paso) * paso; m < finTurno; m += paso) siguiente.delete(claveCelda(dia, m));
    return siguiente;
  }
  const faltan = Math.max(1, Math.ceil(duracion / paso));
  const libres: number[] = [];
  for (let m = minuto; libres.length < faltan && m < hasta && !abierta(m); m += paso) libres.push(m);
  for (let m = minuto - paso; libres.length < faltan && m >= desde && !abierta(m); m -= paso) libres.push(m);
  // Si no cabe un turno entero (hueco corto entre horas abiertas), no se toca nada: rellenarlo correría el turno siguiente.
  if (libres.length < faltan) return siguiente;
  for (const m of libres) siguiente.add(claveCelda(dia, m));
  return siguiente;
}

export function franjasDeCeldas(celdas: Iterable<string>, paso: number): FranjaDia[] {
  const porDia = new Map<number, number[]>();
  for (const clave of celdas) {
    const { dia, minuto } = leerClave(clave);
    porDia.set(dia, [...(porDia.get(dia) ?? []), minuto]);
  }
  const franjas: FranjaDia[] = [];
  for (const dia of [...porDia.keys()].sort((a, b) => a - b)) {
    const minutos = porDia.get(dia)!.sort((a, b) => a - b);
    let inicio = minutos[0];
    let fin = inicio + paso;
    for (const m of minutos.slice(1)) {
      if (m === fin) {
        fin += paso;
        continue;
      }
      franjas.push({ dia_semana: dia, desde: textoHora(inicio), hasta: textoHora(fin) });
      inicio = m;
      fin = m + paso;
    }
    franjas.push({ dia_semana: dia, desde: textoHora(inicio), hasta: textoHora(fin) });
  }
  return franjas;
}

/** Minuto en que empieza cada turno completo de una franja. */
export function iniciosDeTurno(desde: string, hasta: string, duracion: number) {
  const inicio = minutosDe(desde);
  return Array.from({ length: turnosEnFranja(desde, hasta, duracion) }, (_, k) => inicio + k * duracion);
}

/** Lo que se guarda desde la grilla: una duración para todas las franjas de la semana. */
export const esquemaHorarioSemana = z
  .object({
    duracion_minutos: z.number().refine((n) => (DURACIONES as readonly number[]).includes(n), "Elige la duración del turno"),
    franjas: z
      .array(z.object({ dia_semana: z.number().int().min(1).max(7), desde: horaValida, hasta: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$|^24:00$/) }))
      .max(70, "Son demasiadas franjas"),
  })
  .superRefine((v, ctx) => {
    for (const f of v.franjas) {
      if (minutosDe(f.hasta) <= minutosDe(f.desde) || turnosEnFranja(f.desde, f.hasta, v.duracion_minutos) < 1) {
        ctx.addIssue({ code: "custom", message: "Hay horas donde no cabe un turno completo", path: ["franjas"] });
        return;
      }
    }
  });
