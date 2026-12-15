/**
 * Textos que el alumno acepta en la ficha de ingreso.
 *
 * BORRADOR: estos textos los redactó Claude como punto de partida y deben revisarse con un abogado
 * antes de usarlos con alumnos reales (Ley 1581 de 2012, Decreto 1377 de 2013, Ley 1480 de 2011).
 * Cada aceptación guarda VERSION_TEXTOS: si cambias una palabra, sube la versión.
 */
export const VERSION_TEXTOS = "borrador-2026-12-15";

export type TextosIngreso = {
  datosSalud: string;
  riesgos: string;
  fotos: string;
};

/** `espacio` es el nombre del espacio del entrenador (quien decide para qué se usan los datos). */
export function textosIngreso(espacio: string): TextosIngreso {
  return {
    datosSalud:
      `Autorizo a ${espacio} a tratar mis datos de salud (las respuestas de este cuestionario, lesiones, mediciones y lo que ` +
      "comparta después) solo para planear y ajustar mi entrenamiento y cuidar mi seguridad. Sé que son datos sensibles, que no " +
      "estoy obligado a darlos y que puedo consultarlos, corregirlos o pedir que se borren cuando quiera. Blister Fitness los guarda " +
      "por encargo del entrenador y no los usa para nada más.",
    riesgos:
      "Entiendo que el ejercicio físico tiene riesgos, como lesiones o malestar. Declaro que mis respuestas son ciertas, que " +
      "avisaré a mi entrenador si mi salud cambia o siento dolor, mareo o falta de aire, y que si tengo dudas consultaré a un " +
      "profesional de salud antes de empezar o seguir.",
    fotos:
      `Autorizo a ${espacio} a guardar fotos de mi progreso físico. Solo las verá el equipo que me entrena y puedo pedir que las ` +
      "borren cuando quiera.",
  };
}
