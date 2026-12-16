"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { crearClienteServidor } from "@/lib/supabase/servidor";

const MENSAJES_BASE = new Set([
  "Esa hora ya no está libre. Elige otra.",
  "Ya tienes 3 reservas por venir. Cancela una o espera a entrenar.",
  "Esta reserva ya no está activa.",
  "Ya faltan menos de 3 horas. Escríbele a tu entrenador para cancelarla.",
  "Reserva no encontrada.",
]);

/** Los mensajes que escribe la base para el alumno se muestran tal cual; cualquier otro, uno genérico. */
function mensaje(error: { message: string }, porDefecto: string) {
  return MENSAJES_BASE.has(error.message) ? error.message : porDefecto;
}

/** Reserva un turno libre. La base vuelve a comprobar que sea suyo, que siga libre y el máximo de reservas. */
export async function reservarTurno(
  alumnoId: string,
  entrenadorId: string,
  iniciaEn: string,
): Promise<{ error?: string }> {
  const datos = z
    .object({
      alumno: z.uuid(),
      entrenador: z.uuid(),
      inicio: z.iso.datetime({ offset: true }),
    })
    .safeParse({
      alumno: alumnoId,
      entrenador: entrenadorId,
      inicio: iniciaEn,
    });
  if (!datos.success) return { error: "Ese turno no es válido." };
  const supabase = await crearClienteServidor();
  const { error } = await supabase.rpc("reservar_turno", {
    p_alumno_id: datos.data.alumno,
    p_entrenador_id: datos.data.entrenador,
    p_inicia_en: datos.data.inicio,
  });
  if (error)
    return {
      error: mensaje(error, "No se pudo reservar. Inténtalo de nuevo."),
    };
  refresh();
  return {};
}

/** Cancela una reserva propia (hasta 3 horas antes; la base lo comprueba). */
export async function cancelarReserva(
  citaId: string,
): Promise<{ error?: string }> {
  if (!z.uuid().safeParse(citaId).success)
    return { error: "Reserva no válida." };
  const supabase = await crearClienteServidor();
  const { error } = await supabase.rpc("cancelar_mi_reserva", {
    p_cita_id: citaId,
  });
  if (error)
    return {
      error: mensaje(error, "No se pudo cancelar. Inténtalo de nuevo."),
    };
  refresh();
  return {};
}
