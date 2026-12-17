"use client";

import { useEffect, useState, useSyncExternalStore, useTransition } from "react";
import { Check } from "lucide-react";
import { guardarAcento } from "@/app/(panel)/configuracion/acciones";
import { ACENTOS, ACENTO_PREDETERMINADO, esAcento } from "@/lib/acentos";
import { CLAVE_ACENTO } from "./scripts-iniciales";

/*
  Color de señal de la app (botón principal, lo activo, el foco). Se guarda en la cuenta (perfiles.acento)
  y, como copia, en este dispositivo: el script inicial lo pinta antes de hidratar y `SincronizarAcento`
  lo corrige con el de la cuenta si en otro dispositivo se eligió otro.
*/

const EVENTO = "cambio-acento";
const suscribir = (aviso: () => void) => {
  window.addEventListener(EVENTO, aviso);
  return () => window.removeEventListener(EVENTO, aviso);
};
const leer = () => document.documentElement.dataset.acento ?? ACENTO_PREDETERMINADO;

/** Pinta el color y deja la copia local (el predeterminado no deja rastro). */
function aplicar(valor: string) {
  const raiz = document.documentElement;
  const predeterminado = valor === ACENTO_PREDETERMINADO;
  if (predeterminado) delete raiz.dataset.acento;
  else raiz.dataset.acento = valor;
  try {
    if (predeterminado) localStorage.removeItem(CLAVE_ACENTO);
    else localStorage.setItem(CLAVE_ACENTO, valor);
  } catch {
    // Sin almacenamiento (modo privado): vale hasta recargar, y la cuenta lo vuelve a poner.
  }
  window.dispatchEvent(new Event(EVENTO));
}

/** Aplica el color guardado en la cuenta si este dispositivo tiene otro (o ninguno). No pinta nada. */
export function SincronizarAcento({ acento }: { acento: string }) {
  useEffect(() => {
    if (esAcento(acento) && acento !== leer()) aplicar(acento);
  }, [acento]);
  return null;
}

export function SelectorAcento() {
  // En el servidor no se sabe qué hay pintado: ninguna muestra marcada hasta hidratar.
  const actual = useSyncExternalStore(suscribir, leer, () => null);
  const [error, setError] = useState<string | null>(null);
  const [, iniciar] = useTransition();
  const elegido = ACENTOS.find((a) => a.valor === actual);

  const elegir = (valor: string) => {
    const anterior = leer();
    aplicar(valor);
    setError(null);
    iniciar(async () => {
      try {
        const { error: fallo } = await guardarAcento(valor);
        if (fallo) setError(fallo);
      } catch {
        // Sin red: se deshace para no dejar un color que la cuenta no conoce.
        aplicar(anterior);
        setError("Sin conexión: no se pudo guardar el color.");
      }
    });
  };

  return (
    <fieldset className="min-w-0">
      <legend className="mb-2.5 flex items-baseline gap-2 text-sm text-grafito">
        Color de señal
        {elegido && <span className="etiqueta">{elegido.nombre}</span>}
      </legend>
      <div className="flex flex-wrap gap-2">
        {ACENTOS.map((o) => {
          const marcado = actual === o.valor;
          return (
            <label
              key={o.valor}
              title={o.nombre}
              className="relative grid size-9 cursor-pointer place-items-center rounded-[var(--radius-control)] ring-1 ring-linea transition-transform duration-150 ease-salida has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-tinta active:scale-[0.94] has-[:checked]:ring-2 has-[:checked]:ring-tinta"
            >
              <input type="radio" name="acento" value={o.valor} checked={marcado} onChange={() => elegir(o.valor)} className="sr-only" />
              <span className="sr-only">{o.nombre}</span>
              {/* La muestra usa el tono del tema visible, como el acento real. */}
              <span
                aria-hidden
                style={{ "--m-osc": o.osc, "--m-cla": o.cla } as React.CSSProperties}
                className="absolute inset-1 rounded-[3px] bg-[var(--m-osc)] in-data-[tema=claro]:bg-[var(--m-cla)]"
              />
              {marcado && <Check aria-hidden className="relative size-4 text-sobre-acento" strokeWidth={3} />}
            </label>
          );
        })}
      </div>
      {error && (
        <p role="alert" className="mt-2 text-xs text-peligro">
          {error}
        </p>
      )}
    </fieldset>
  );
}
