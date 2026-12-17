import { DIAS_SEMANA, claveCelda, iniciosDeTurno, minutosDe, type FranjaDia } from "@/lib/reservas";
import type { HorarioReservaFila } from "@/lib/supabase/tipos-bd";

export type Franja = Pick<HorarioReservaFila, "id" | "dia_semana" | "desde" | "hasta" | "duracion_minutos">;

const INICIO_DIA = 5 * 60;
const FIN_DIA = 23 * 60;

/** De 5 a. m. a 11 p. m., más lo que ya estuviera abierto fuera de esa ventana. */
export function ventanaVisible(franjas: Franja[]): readonly [number, number] {
  let desde = INICIO_DIA;
  let hasta = FIN_DIA;
  for (const f of franjas) {
    desde = Math.min(desde, Math.floor(minutosDe(f.desde) / 60) * 60);
    hasta = Math.max(hasta, Math.ceil(minutosDe(f.hasta) / 60) * 60);
  }
  return [desde, Math.min(hasta, 24 * 60)];
}

/** Por día: dónde empieza cada turno y qué celdas sobran porque no alcanzan para uno. */
export function resumirTurnos(franjas: FranjaDia[], duracion: number, paso: number) {
  const inicios = new Map<string, number>();
  const sobrantes = new Set<string>();
  const dias = DIAS_SEMANA.map((d) => {
    const bloques = franjas
      .filter((f) => f.dia_semana === d.valor)
      .map((f) => {
        const turnos = iniciosDeTurno(f.desde, f.hasta, duracion);
        for (const t of turnos) inicios.set(claveCelda(d.valor, Math.floor(t / paso) * paso), t);
        const finTurnos = minutosDe(f.desde) + turnos.length * duracion;
        for (let m = Math.ceil(finTurnos / paso) * paso; m < minutosDe(f.hasta); m += paso) sobrantes.add(claveCelda(d.valor, m));
        return { ...f, turnos, sobra: minutosDe(f.hasta) - finTurnos };
      });
    return { ...d, bloques };
  });
  return { dias, inicios, sobrantes };
}

export type ResumenSemana = ReturnType<typeof resumirTurnos>;
