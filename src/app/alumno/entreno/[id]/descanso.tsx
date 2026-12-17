"use client";

import { useEffect, useRef, useState } from "react";
import { Timer, X } from "lucide-react";

/** Descanso en curso: termina en `fin` (ms desde epoch). Se cuenta por reloj, así sigue bien si el teléfono se bloquea. */
export type Descanso = { fin: number; total: number; siguiente: string };

/** Si el ejercicio no dice cuánto descansar. */
export const DESCANSO_PREDETERMINADO = 90;

const mmss = (segundos: number) =>
  `${Math.floor(segundos / 60)}:${String(segundos % 60).padStart(2, "0")}`;

/** Empieza un descanso de `segundos`. Prepara el sonido dentro del toque del alumno (el navegador lo exige). */
export function nuevoDescanso(segundos: number, siguiente: string): Descanso {
  prepararSonido();
  return { fin: Date.now() + segundos * 1000, total: segundos, siguiente };
}

let contexto: AudioContext | null = null;
function prepararSonido() {
  try {
    contexto ??= new AudioContext();
    if (contexto.state === "suspended") void contexto.resume();
  } catch {
    contexto = null;
  }
}

/** Dos pitidos cortos y una vibración, si el teléfono lo permite. */
function avisarFin() {
  navigator.vibrate?.([200, 100, 200]);
  if (!contexto) return;
  for (const desfase of [0, 0.25]) {
    const osc = contexto.createOscillator();
    const volumen = contexto.createGain();
    osc.frequency.value = 880;
    volumen.gain.setValueAtTime(0.2, contexto.currentTime + desfase);
    volumen.gain.exponentialRampToValueAtTime(
      0.001,
      contexto.currentTime + desfase + 0.18,
    );
    osc.connect(volumen).connect(contexto.destination);
    osc.start(contexto.currentTime + desfase);
    osc.stop(contexto.currentTime + desfase + 0.2);
  }
}

/**
 * Barra fija abajo con la cuenta atrás del descanso entre series. Se puede sumar o quitar 15 s o
 * saltarlo. Al llegar a cero suena, vibra y avisa a lectores de pantalla; luego se cierra sola.
 */
export function BarraDescanso({
  descanso,
  alCambiar,
}: {
  descanso: Descanso | null;
  alCambiar: (d: Descanso | null) => void;
}) {
  const [ahora, setAhora] = useState(() => Date.now());
  const avisado = useRef<number | null>(null);

  useEffect(() => {
    if (!descanso) return;
    const tic = () => setAhora(Date.now());
    tic();
    const intervalo = setInterval(tic, 250);
    document.addEventListener("visibilitychange", tic);
    return () => {
      clearInterval(intervalo);
      document.removeEventListener("visibilitychange", tic);
    };
  }, [descanso]);

  const restante = descanso
    ? Math.max(0, Math.ceil((descanso.fin - ahora) / 1000))
    : 0;
  const terminado = descanso !== null && restante === 0;

  useEffect(() => {
    if (!descanso || !terminado || avisado.current === descanso.fin) return;
    avisado.current = descanso.fin;
    avisarFin();
    const cerrar = setTimeout(() => alCambiar(null), 4000);
    return () => clearTimeout(cerrar);
  }, [descanso, terminado, alCambiar]);

  if (!descanso) return null;
  const sumar = (segundos: number) =>
    alCambiar({
      ...descanso,
      fin: Math.max(Date.now(), descanso.fin + segundos * 1000),
      total: Math.max(1, descanso.total + segundos),
    });
  const avance = Math.min(1, 1 - restante / descanso.total);

  return (
    <div
      role="region"
      aria-label="Descanso"
      className="fixed inset-x-0 bottom-0 z-30 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
    >
      <div className="mx-auto max-w-xl overflow-hidden rounded-[var(--radius-tarjeta)] bg-tinta text-fondo shadow-lg">
        <div aria-hidden className="h-1 bg-fondo/15">
          <div
            className="h-full bg-acento transition-[width] duration-200 ease-linear motion-reduce:transition-none"
            style={{ width: `${avance * 100}%` }}
          />
        </div>
        <div className="flex items-center gap-3 px-4 py-3">
          <Timer aria-hidden className="size-5 shrink-0" />
          <div className="min-w-0 flex-1">
            <p aria-live="polite" className="text-sm font-medium">
              {terminado ? "¡A la siguiente serie!" : "Descansa"}
            </p>
            <p className="truncate text-xs text-fondo/70">
              {descanso.siguiente}
            </p>
          </div>
          {!terminado && (
            <>
              <span
                className="cifra text-2xl tabular-nums"
                aria-label={`Quedan ${restante} segundos`}
              >
                {mmss(restante)}
              </span>
              <div className="flex gap-1">
                <button
                  type="button"
                  onClick={() => sumar(-15)}
                  className="h-9 rounded-[var(--radius-control)] px-2 text-sm hover:bg-fondo/10"
                  aria-label="Quitar 15 segundos"
                >
                  −15
                </button>
                <button
                  type="button"
                  onClick={() => sumar(15)}
                  className="h-9 rounded-[var(--radius-control)] px-2 text-sm hover:bg-fondo/10"
                  aria-label="Sumar 15 segundos"
                >
                  +15
                </button>
              </div>
            </>
          )}
          <button
            type="button"
            onClick={() => alCambiar(null)}
            className="grid size-9 place-items-center rounded-[var(--radius-control)] hover:bg-fondo/10"
            aria-label={terminado ? "Cerrar" : "Saltar el descanso"}
          >
            <X aria-hidden className="size-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
