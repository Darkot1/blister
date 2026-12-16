"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { obtenerContexto } from "@/lib/sesion";
import { esquemaHorario } from "@/lib/reservas";

export type EstadoHorario = {
  ok?: boolean;
  error?: string;
  errores?: Partial<
    Record<"dia_semana" | "desde" | "hasta" | "duracion_minutos", string[]>
  >;
};

/**
 * Abre una franja de horas libres del entrenador que la crea. RLS (horarios_reserva_gestionar) solo
 * deja abrir las propias a propietario, admin y entrenador; la base impide que se crucen en el mismo día.
 */
export async function agregarHorario(
  _: EstadoHorario,
  formData: FormData,
): Promise<EstadoHorario> {
  const datos = esquemaHorario.safeParse(Object.fromEntries(formData));
  if (!datos.success)
    return { errores: z.flattenError(datos.error).fieldErrors };

  const { supabase, usuarioId, organizacionId } = await obtenerContexto();
  const { error } = await supabase.from("horarios_reserva").insert({
    organizacion_id: organizacionId,
    entrenador_id: usuarioId,
    ...datos.data,
  });
  if (error?.code === "23P01")
    return { error: "Esa franja se cruza con otra del mismo día." };
  if (error)
    return {
      error:
        "No se pudo guardar. Solo el equipo que entrena puede abrir horas.",
    };
  refresh();
  return { ok: true };
}

/** Cierra una franja. Las citas ya reservadas en ella se mantienen. */
export async function quitarHorario(id: string): Promise<{ error?: string }> {
  if (!z.uuid().safeParse(id).success) return { error: "Franja no válida." };
  const { supabase } = await obtenerContexto();
  const { data, error } = await supabase
    .from("horarios_reserva")
    .delete()
    .eq("id", id)
    .select("id");
  if (error || !data?.length) return { error: "No se pudo quitar la franja." };
  refresh();
  return {};
}
