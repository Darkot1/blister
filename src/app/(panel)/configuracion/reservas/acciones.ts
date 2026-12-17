"use server";

import { refresh } from "next/cache";
import { obtenerContexto } from "@/lib/sesion";
import { esquemaHorarioSemana, type FranjaDia } from "@/lib/reservas";

/**
 * Guarda de una vez el horario de reservas que el entrenador pintó en la grilla. La base reemplaza
 * todas sus franjas en una transacción (guardar_mi_horario): si algo no vale, no cambia nada.
 * RLS (horarios_reserva_gestionar) solo deja abrir las propias a propietario, admin y entrenador.
 */
export async function guardarHorario(entrada: {
  duracion_minutos: number;
  franjas: FranjaDia[];
}): Promise<{ ok?: boolean; error?: string }> {
  const datos = esquemaHorarioSemana.safeParse(entrada);
  if (!datos.success)
    return {
      error:
        datos.error.issues[0]?.message ?? "Revisa el horario antes de guardar.",
    };

  const { supabase, organizacionId } = await obtenerContexto();
  const { duracion_minutos, franjas } = datos.data;
  const { error } = await supabase.rpc("guardar_mi_horario", {
    p_organizacion_id: organizacionId,
    p_franjas: franjas.map((f) => ({ ...f, duracion_minutos })),
  });
  if (error?.code === "23P01")
    return { error: "Dos franjas del mismo día se cruzan." };
  if (error?.code === "23514")
    return { error: "Hay horas donde no cabe un turno completo." };
  if (error?.code === "42501")
    return { error: "Solo el equipo que entrena puede abrir horas." };
  if (error)
    return { error: "No se pudo guardar el horario. Intenta de nuevo." };
  refresh();
  return { ok: true };
}
