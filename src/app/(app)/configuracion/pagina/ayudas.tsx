"use client";

import { useState } from "react";
import { Check, ChevronDown, Copy, Lightbulb } from "lucide-react";
import { AnimatePresence, m } from "motion/react";
import { CURVA_SALIDA } from "@/components/ui/movimiento";

/** Copiar al portapapeles con confirmación breve ("Copiado"). Sin permiso, no hace nada: el texto sigue visible. */
export function useCopiar() {
  const [copiado, setCopiado] = useState<string | null>(null);
  const copiar = async (texto: string, cual = "general") => {
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado(cual);
      setTimeout(() => setCopiado((c) => (c === cual ? null : c)), 1800);
    } catch {
      // Sin portapapeles: el texto está a la vista para copiarlo a mano.
    }
  };
  return { copiado, copiar };
}

/**
 * Cómo escribir algo que atraiga alumnos: unas pocas reglas concretas, plegables para no estorbar a
 * quien ya sabe. Abierto la primera vez (al crear la página), cerrado al editar.
 */
export function Consejo({ titulo = "Cómo escribirlo para atraer alumnos", abierto = false, children }: { titulo?: string; abierto?: boolean; children: React.ReactNode }) {
  return (
    <details open={abierto} className="plegable group rounded-2xl bg-hueso/60 px-4 py-3 text-sm">
      <summary className="flex cursor-pointer list-none items-center gap-2 font-medium text-grafito transition-colors hover:text-tinta [&::-webkit-details-marker]:hidden">
        <Lightbulb aria-hidden className="size-4 shrink-0 text-tenue transition-colors group-open:text-aviso" />
        <span className="min-w-0 flex-1">{titulo}</span>
        <span aria-hidden className="text-xs text-tenue group-open:hidden">Ver</span>
        <span aria-hidden className="hidden text-xs text-tenue group-open:inline">Ocultar</span>
        <ChevronDown aria-hidden className="size-3.5 shrink-0 text-tenue transition-transform duration-200 ease-salida group-open:rotate-180" />
      </summary>
      <div className="mt-2.5 space-y-2 text-grafito [&_li]:pl-1 [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5">{children}</div>
    </details>
  );
}

/** Ejemplos que se pueden tomar con un toque y luego adaptar. */
export function Ejemplos({ ejemplos, alElegir, etiqueta = "Ejemplos (tócalo para usarlo y luego adáptalo)" }: { ejemplos: readonly string[]; alElegir: (texto: string) => void; etiqueta?: string }) {
  return (
    <div>
      <p className="mb-1.5 text-xs text-tenue">{etiqueta}</p>
      <ul className="flex flex-wrap gap-1.5">
        {ejemplos.map((e) => (
          <li key={e} className="min-w-0 max-w-full">
            <button
              type="button"
              onClick={() => alElegir(e)}
              className="max-w-full rounded-2xl border border-linea px-3 py-1.5 text-left text-xs text-grafito transition-[color,border-color,background-color,transform] duration-150 ease-salida hover:border-linea-fuerte hover:bg-hueso/40 hover:text-tinta active:scale-[0.97]"
            >
              {e}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Un texto listo para copiar y enviar (p. ej., el mensaje para pedir un testimonio). */
export function TextoCopiable({ texto, etiqueta }: { texto: string; etiqueta: string }) {
  const { copiado, copiar } = useCopiar();
  return (
    <div className="rounded-2xl border border-linea p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium text-tenue">{etiqueta}</p>
        <button
          type="button"
          onClick={() => copiar(texto)}
          className="tactil inline-flex shrink-0 items-center rounded-[var(--radius-control)] px-2.5 py-1 text-xs font-medium text-grafito transition-[color,background-color,transform] duration-150 ease-salida hover:bg-hueso hover:text-tinta active:scale-[0.96]"
        >
          <EstadoCopia copiado={Boolean(copiado)} />
        </button>
      </div>
      <p className="mt-1.5 text-sm whitespace-pre-line text-grafito">{texto}</p>
      <span role="status" className="sr-only">{copiado ? "Texto copiado" : ""}</span>
    </div>
  );
}

/**
 * Copiar → Copiado: el icono y el texto cambian juntos con un fundido corto (y algo de desenfoque), para
 * que se lea como el mismo botón confirmando, no como uno nuevo.
 */
export function EstadoCopia({ copiado, texto = "Copiar" }: { copiado: boolean; texto?: string }) {
  return (
    <AnimatePresence mode="popLayout" initial={false}>
      <m.span
        key={copiado ? "si" : "no"}
        initial={{ opacity: 0, scale: 0.85, filter: "blur(2px)" }}
        animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
        exit={{ opacity: 0, scale: 0.85, filter: "blur(2px)" }}
        transition={{ duration: 0.18, ease: CURVA_SALIDA }}
        className="inline-flex items-center gap-1.5"
      >
        {copiado ? <Check aria-hidden className="size-3.5 text-exito" /> : <Copy aria-hidden className="size-3.5" />}
        {copiado ? "Copiado" : texto}
      </m.span>
    </AnimatePresence>
  );
}
