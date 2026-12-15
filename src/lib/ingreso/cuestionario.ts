/**
 * Cuestionario de salud de la ficha de ingreso.
 *
 * Preguntas propias de Blister para detectar cuándo conviene revisar antes de entrenar. No es el
 * PAR-Q+ (ese cuestionario solo puede usarse completo y sin cambios) ni reemplaza una valoración
 * médica. Si cambias una pregunta, sube VERSION_CUESTIONARIO: cada respuesta guarda la versión.
 */
export const VERSION_CUESTIONARIO = "salud-2026-12-15";

export type PreguntaSalud = { id: string; texto: string };

export const PREGUNTAS_SALUD: readonly PreguntaSalud[] = [
  { id: "corazon_presion", texto: "¿Te han diagnosticado una enfermedad del corazón o presión arterial alta?" },
  { id: "dolor_pecho", texto: "En el último año, ¿has sentido dolor u opresión en el pecho, en reposo o al hacer esfuerzo?" },
  { id: "mareo_desmayo", texto: "En el último año, ¿te has desmayado o has tenido mareos fuertes?" },
  {
    id: "condicion_cronica",
    texto: "¿Tienes otra condición de salud de largo plazo (por ejemplo diabetes, asma o epilepsia) o tomas medicamentos de forma permanente?",
  },
  {
    id: "lesion_dolor",
    texto: "¿Tienes una lesión, una cirugía reciente o dolor en huesos, músculos o articulaciones que pueda empeorar con el ejercicio?",
  },
  { id: "embarazo", texto: "¿Estás en embarazo o tuviste un parto en los últimos 6 meses?" },
  { id: "restriccion_medica", texto: "¿Algún profesional de salud te ha pedido limitar o evitar la actividad física?" },
];

export const ETIQUETA_PREGUNTA: Record<string, string> = Object.fromEntries(PREGUNTAS_SALUD.map((p) => [p.id, p.texto]));
