"use client";

import type { Borrador } from "../modelo";

export type PropsPaso = {
  b: Borrador;
  cambiar: <K extends keyof Borrador>(campo: K, valor: Borrador[K]) => void;
  actualizar: (cambio: (b: Borrador) => Borrador) => void;
  errores: Record<string, string[] | undefined>;
  /** Creando la página: los consejos van abiertos. */
  creando: boolean;
};

/** Bloque de un paso: título del bloque y su contenido (sin la tarjeta exterior, la pone el editor). */
export function Bloque({ id, titulo, accion, children }: { id: string; titulo: string; accion?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="space-y-3 border-t border-linea pt-5 first:border-t-0 first:pt-0">
      <div className="flex items-center justify-between gap-3">
        <h3 id={id} className="min-w-0 font-semibold">{titulo}</h3>
        {accion && <span className="shrink-0 whitespace-nowrap">{accion}</span>}
      </div>
      {children}
    </section>
  );
}

/** Opción tipo chip (radio): seleccionada en marfil, como los filtros de la app. */
export const claseOpcion =
  "inline-flex h-9 cursor-pointer items-center rounded-[var(--radius-control)] border border-linea px-3.5 text-sm text-grafito transition-[color,background-color,border-color,transform] duration-150 ease-salida active:scale-[0.97] hover:border-linea-fuerte has-[:checked]:border-tinta has-[:checked]:bg-tinta has-[:checked]:text-sobre-tinta has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-acento";

export const claseIcono =
  "tactil grid size-8 shrink-0 place-items-center rounded-[var(--radius-control)] text-tenue transition-[color,background-color,transform] duration-150 ease-salida hover:bg-hueso hover:text-tinta active:scale-90 disabled:opacity-30";
