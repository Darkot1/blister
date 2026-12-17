"use client";

import { Check, Circle } from "lucide-react";
import { AnimatePresence, m } from "motion/react";
import { claseControl } from "@/components/ui/campo";
import { Compartir } from "../compartir";
import { lista, type Paso } from "../modelo";
import { Bloque, type PropsPaso } from "./comun";

export function PasoPublicar({
  b,
  cambiar,
  errores,
  enlace,
  quien,
  publicada,
  irA,
}: PropsPaso & {
  enlace: string;
  quien: string;
  /** Ya publicada en la base (no solo marcada en el borrador). */
  publicada: boolean;
  irA: (paso: Paso) => void;
}) {
  const puntos = lista(b);
  const hechos = puntos.filter((p) => p.hecho).length;
  return (
    <div className="space-y-6">
      {publicada && (
        <Bloque id="b-compartir" titulo="Comparte tu página">
          <Compartir enlace={enlace} quien={quien} />
        </Bloque>
      )}

      <Bloque id="b-lista" titulo="Lo que más ayuda a conseguir alumnos" accion={<span className="text-xs tabular-nums text-tenue">{hechos} de {puntos.length}</span>}>
        <div aria-hidden className="h-1.5 overflow-hidden rounded-[var(--radius-control)] bg-hueso">
          <div className="h-full origin-left rounded-[var(--radius-control)] bg-tinta transition-transform duration-500 ease-movimiento" style={{ transform: `scaleX(${hechos / puntos.length})` }} />
        </div>
        <ul className="divide-y divide-linea">
          {puntos.map((p) => (
            <li key={p.id} className="flex items-center gap-3 py-2 text-sm">
              <AnimatePresence mode="popLayout" initial={false}>
                <m.span
                  key={p.hecho ? "si" : "no"}
                  initial={{ opacity: 0, scale: 0.6 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.6 }}
                  transition={{ type: "spring", duration: 0.35, bounce: 0.3 }}
                  className="grid shrink-0 place-items-center"
                >
                  {p.hecho ? <Check aria-hidden className="size-4 text-exito" /> : <Circle aria-hidden className="size-4 text-tenue" />}
                </m.span>
              </AnimatePresence>
              <span className={`min-w-0 flex-1 ${p.hecho ? "text-grafito" : ""}`}>
                {p.texto}
                <span className="sr-only">{p.hecho ? " (listo)" : " (pendiente)"}</span>
              </span>
              {!p.hecho && (
                <button type="button" onClick={() => irA(p.paso)} className="tactil shrink-0 rounded-[var(--radius-control)] px-2 py-1 text-xs font-medium text-grafito underline underline-offset-2 hover:text-tinta">
                  Completar
                </button>
              )}
            </li>
          ))}
        </ul>
        {!publicada && hechos < puntos.length && <p className="text-sm text-tenue">Puedes publicar ya y completar lo demás después.</p>}
      </Bloque>

      <Bloque id="b-enlace" titulo="Tu enlace">
        <div>
          <label htmlFor="slug" className="mb-1.5 block text-sm font-medium text-grafito">Dirección de tu página</label>
          <div className="flex items-center gap-1.5">
            <span className="shrink-0 text-sm text-tenue">/e/</span>
            <input
              id="slug"
              value={b.slug}
              onChange={(e) => cambiar("slug", e.target.value.toLowerCase())}
              autoComplete="off"
              spellCheck={false}
              maxLength={40}
              aria-invalid={Boolean(errores.slug)}
              aria-describedby="slug-ayuda"
              className={`${claseControl} min-w-0`}
            />
          </div>
          <p id="slug-ayuda" className={`mt-1.5 text-sm ${errores.slug ? "text-peligro" : "text-tenue"}`}>
            {errores.slug?.[0] ?? "Corto y fácil de dictar, p. ej. entrena-con-laura. Si lo cambias después, el enlace anterior deja de funcionar."}
          </p>
        </div>
        {publicada && (
          <label className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl bg-hueso/60 px-4 py-3 transition-colors duration-200 hover:bg-hueso">
            <span>
              <span className="block text-sm font-medium">Página visible</span>
              <span className="block text-xs text-tenue">Apagada, el enlace muestra «no encontrada» y sale de Google.</span>
            </span>
            <input name="pagina_publica" type="checkbox" role="switch" checked={b.pagina_publica} onChange={(e) => cambiar("pagina_publica", e.target.checked)} className="peer sr-only" />
            <span aria-hidden className="relative h-6 w-10 shrink-0 rounded-[var(--radius-control)] bg-linea-fuerte transition-colors peer-checked:bg-acento peer-focus-visible:ring-2 peer-focus-visible:ring-acento peer-focus-visible:ring-offset-2">
              <span className={`absolute top-0.5 left-0.5 size-5 rounded-[var(--radius-chip)] bg-white transition-transform duration-200 ease-salida ${b.pagina_publica ? "translate-x-4" : ""}`} />
            </span>
          </label>
        )}
      </Bloque>
    </div>
  );
}
