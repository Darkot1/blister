const ANCHO = 96; // ancho de una baldosa en pantalla
const ALTO = 48; // alto (2:1)
export const COLUMNAS = 12;
export const FILAS = 10;
export const ALTO_MURO = 100;

export type Pantalla = { x: number; y: number };

/** Punto (c, r) del piso en coordenadas de pantalla. */
export const iso = (c: number, r: number): Pantalla => ({ x: ((c - r) * ANCHO) / 2, y: ((c + r) * ALTO) / 2 });
export const puntos = (...ps: Pantalla[]) => ps.map((p) => `${p.x},${p.y}`).join(" ");
export const subir = (p: Pantalla, h: number): Pantalla => ({ x: p.x, y: p.y - h });
export const rombo = (c: number, r: number, dc: number, dr: number) => puntos(iso(c, r), iso(c + dc, r), iso(c + dc, r + dr), iso(c, r + dr));

export type EstadoMonitor = "apagado" | "libre" | "trabajando" | "listo";

/** Marco completo del plano (zoom 1). */
const MARCO = (() => {
  const x = iso(0, FILAS).x - 16;
  const y = iso(0, 0).y - ALTO_MURO - 24;
  return { x, y, w: iso(COLUMNAS, 0).x - x + 16, h: iso(COLUMNAS, FILAS).y - y + 30 };
})();
export const ZOOM_MAX = 3.5;
type Vista = { z: number; cx: number; cy: number };
export const VISTA_INICIAL: Vista = { z: 1, cx: MARCO.x + MARCO.w / 2, cy: MARCO.y + MARCO.h / 2 };
export const CENTRO_SALA = subir(iso(9.5, 2.6), 30);

/** Mantiene el encuadre dentro del plano. */
export function limitar(v: Vista): Vista {
  const z = Math.min(ZOOM_MAX, Math.max(1, v.z));
  const medioW = MARCO.w / (2 * z);
  const medioH = MARCO.h / (2 * z);
  return {
    z,
    cx: Math.min(MARCO.x + MARCO.w - medioW, Math.max(MARCO.x + medioW, v.cx)),
    cy: Math.min(MARCO.y + MARCO.h - medioH, Math.max(MARCO.y + medioH, v.cy)),
  };
}
export const encuadre = (v: Vista) => ({ x: v.cx - MARCO.w / (2 * v.z), y: v.cy - MARCO.h / (2 * v.z), w: MARCO.w / v.z, h: MARCO.h / v.z });

/** Acerca o aleja manteniendo fijo el punto `foco` (por defecto, el centro). */
export function escalar(v: Vista, factor: number, foco?: Pantalla): Vista {
  const z = Math.min(ZOOM_MAX, Math.max(1, v.z * factor));
  if (!foco) return limitar({ ...v, z });
  return limitar({ z, cx: foco.x - ((foco.x - v.cx) * v.z) / z, cy: foco.y - ((foco.y - v.cy) * v.z) / z });
}
