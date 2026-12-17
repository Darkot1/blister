import { ETIQUETA_TIPO_CITA } from "@/lib/formato";
import type { DiaDeSesion, PlanActivo } from "@/lib/entrenamiento/planes";

export type CitaVista = {
  id: string;
  alumnoId: string;
  alumno: string;
  tipo: string;
  estado: string;
  notas: string | null;
  iniciaEn: string;
  terminaEn: string;
  /** Día del plan que se entrena en la cita, si se eligió. */
  rutina: DiaDeSesion | null;
  /** Sesión de la cita (para registrar lo que hizo el alumno). */
  sesionId: string | null;
  /** Plan activo del alumno. */
  plan: PlanActivo | null;
  /** Día del plan que se sugiere si la cita aún no tiene uno: las citas de la semana siguen el orden del plan. */
  diaSugeridoId: string | null;
  /** Estado en Google Calendar; null si el entrenador no lo conectó. */
  google: "sincronizada" | "pendiente" | "error" | null;
  googleError: string | null;
};

export type AlumnoAgenda = {
  id: string;
  nombre: string;
  plan: PlanActivo | null;
  /** Si tiene correo en su ficha (sin el correo en sí): decide si Google le envía la invitación. */
  tieneCorreo: boolean;
};

/** Qué se hace en la cita: el día del plan si lo hay; si no, el tipo de cita. */
export const queSeHace = (c: CitaVista) => c.rutina?.dia ?? ETIQUETA_TIPO_CITA[c.tipo] ?? c.tipo;

export type Borrador = { fecha?: string; hora?: string; alumnoId?: string };
