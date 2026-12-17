import { useSyncExternalStore } from "react";
import { AGENTES } from "@/lib/agentes/catalogo";
import { PUESTOS } from "./movimiento";

// Los puestos se guardan en este navegador: aún no hay tabla en la base de datos.

/** puesto → agente */
export type Puestos = Record<string, string>;

const CLAVE = "oficina-agentes";
const VACIO: Puestos = {};
const avisos = new Set<() => void>();
let actuales: Puestos | null = null;

function leerPuestos(): Puestos {
  if (actuales) return actuales;
  try {
    const crudo = JSON.parse(localStorage.getItem(CLAVE) ?? "{}");
    // Solo puestos y agentes que existen (el líder no ocupa puesto), y cada agente en un único puesto.
    const vistos = new Set<string>();
    actuales = {};
    for (const [puesto, agente] of Object.entries(crudo)) {
      if (typeof agente !== "string" || !PUESTOS.some((p) => p.id === puesto) || !AGENTES.some((a) => a.id === agente) || vistos.has(agente)) continue;
      vistos.add(agente);
      actuales[puesto] = agente;
    }
  } catch {
    actuales = {};
  }
  return actuales;
}

export function guardarPuestos(puestos: Puestos) {
  actuales = puestos;
  try {
    localStorage.setItem(CLAVE, JSON.stringify(puestos));
  } catch {
    // Sin almacenamiento (modo privado): la oficina dura hasta recargar.
  }
  avisos.forEach((avisar) => avisar());
}

export function usePuestos() {
  return useSyncExternalStore(
    (avisar) => {
      avisos.add(avisar);
      return () => avisos.delete(avisar);
    },
    leerPuestos,
    () => VACIO,
  );
}

/** Coloca un agente en un puesto (si ya tenía otro, se muda) y devuelve el nuevo reparto. */
export function colocar(puestos: Puestos, puesto: string, agente: string): Puestos {
  const siguiente = Object.fromEntries(Object.entries(puestos).filter(([, a]) => a !== agente));
  siguiente[puesto] = agente;
  return siguiente;
}

export const puestoDe = (puestos: Puestos, agente: string) => PUESTOS.find((p) => puestos[p.id] === agente);

/** Minuto actual (se actualiza solo); null en el servidor para no romper la hidratación. */
export function useMinuto() {
  return useSyncExternalStore(
    (avisar) => {
      const id = setInterval(avisar, 15_000);
      return () => clearInterval(id);
    },
    () => Math.floor(Date.now() / 60_000),
    () => null,
  );
}

/* ---------- Oficina ---------- */

/** Un alumno para el buscador de la junta. */
export type AlumnoJunta = { id: string; nombre: string; detalle?: string };

/** Página del historial de juntas (paginado en el servidor, `?pagina=`). */
export type PaginaHistorial = { pagina: number; total: number; porPagina: number };
