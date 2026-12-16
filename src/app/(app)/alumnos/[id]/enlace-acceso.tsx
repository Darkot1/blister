"use client";

import { useState, useTransition } from "react";
import { Check, Copy, Link2, MessageCircle } from "lucide-react";
import { clasesBoton } from "@/components/ui/boton";
import { crearEnlaceAccesoAlumno } from "../acciones";

/**
 * Genera el enlace de acceso a la app y lo deja listo para copiar o mandar por WhatsApp.
 * El enlace solo se ve aquí, una vez (en la base solo queda su huella): si se pierde o se recarga la
 * página, se genera otro y el anterior deja de servir.
 */
export function EnlaceAcceso({ alumnoId, nombre, hayPendiente }: { alumnoId: string; nombre: string; hayPendiente: boolean }) {
  const [enlace, setEnlace] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copiado, setCopiado] = useState(false);
  const [pendiente, iniciar] = useTransition();

  const generar = () =>
    iniciar(async () => {
      setError(null);
      setCopiado(false);
      const r = await crearEnlaceAccesoAlumno(alumnoId);
      if (r.enlace) setEnlace(r.enlace);
      else setError(r.error ?? "No se pudo generar el enlace.");
    });

  const copiar = async () => {
    if (!enlace) return;
    try {
      await navigator.clipboard.writeText(enlace);
      setCopiado(true);
    } catch {
      setError("No se pudo copiar: selecciona el enlace y cópialo a mano.");
    }
  };

  if (enlace) {
    const mensaje = `Hola ${nombre}, aquí puedes ver tu plan de entrenamiento de cada día: ${enlace}`;
    return (
      <div className="space-y-2">
        <p className="text-sm text-grafito">
          Mándale este enlace a {nombre}. Sirve una vez y vence en 7 días. No lo abras tú: es para su celular.
        </p>
        <input
          readOnly
          value={enlace}
          aria-label="Enlace de acceso a la app"
          onFocus={(e) => e.currentTarget.select()}
          className="cifra h-9 w-full rounded-[var(--radius-control)] bg-hueso px-3 text-xs text-tinta ring-1 ring-linea"
        />
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={copiar} className={clasesBoton("secundario", "h-9 text-sm")}>
            {copiado ? <Check aria-hidden className="size-4" /> : <Copy aria-hidden className="size-4" />}
            {copiado ? "Copiado" : "Copiar"}
          </button>
          <a
            href={`https://wa.me/?text=${encodeURIComponent(mensaje)}`}
            target="_blank"
            rel="noopener noreferrer"
            className={clasesBoton("secundario", "h-9 text-sm")}
          >
            <MessageCircle aria-hidden className="size-4" /> WhatsApp
          </a>
        </div>
        {error && <p className="text-sm text-peligro">{error}</p>}
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <button type="button" disabled={pendiente} onClick={generar} className={clasesBoton("secundario", "h-9 text-sm")}>
        <Link2 aria-hidden className="size-4" />
        {pendiente ? "Generando…" : hayPendiente ? "Generar un enlace nuevo" : "Invitar a la app"}
      </button>
      {hayPendiente && (
        <p className="text-xs text-tenue">
          Ya hay un enlace sin usar, pero solo se muestra al generarlo. Si no lo guardaste, genera otro: el anterior deja de servir.
        </p>
      )}
      {error && <p className="text-sm text-peligro">{error}</p>}
    </div>
  );
}
