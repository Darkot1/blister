/** Pestañas de la vista general: una lista a la vez, para que la página no se sature. */
export const VISTAS = [
  { valor: "por-hacer", texto: "Por hacer" },
  { valor: "hechas", texto: "Hechas" },
  { valor: "empezar", texto: "Empezar una" },
] as const;
export type Vista = (typeof VISTAS)[number]["valor"];

export const FILTROS = [
  { valor: "", texto: "Todas", estados: null },
  { valor: "en_curso", texto: "En curso", estados: ["en_curso"] },
  { valor: "programada", texto: "Por hacer", estados: ["programada"] },
  { valor: "completada", texto: "Hechas", estados: ["completada"] },
] as const;

/** En la búsqueda dentro del historial, cuántas sesiones recientes se revisan como máximo. */
export const TOPE_BUSQUEDA = 500;
/** En la búsqueda general, cuántos alumnos coincidentes se consultan como máximo. */
export const TOPE_ALUMNOS = 200;

/** Sin tildes ni mayúsculas: "jose" encuentra a "José". */
export const normalizar = (t: string) => t.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

export const esId = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v);

export type Alumno = { id: string; nombres: string; apellidos: string };
