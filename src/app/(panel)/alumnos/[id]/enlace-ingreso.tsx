"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Check, Copy, Link2, MessageCircle } from "lucide-react";
import { clasesBoton } from "@/components/ui/boton";
import { crearEnlaceIngreso } from "../acciones";

/**
 * Genera el enlace de la ficha de ingreso y lo deja listo para copiar o mandar por WhatsApp.
 * El enlace solo se ve aquí, una vez: si se pierde, se genera otro (y el anterior deja de servir).
 * Con `generarAlAbrir` (alumno recién agregado) se genera solo, si no hay otro vigente: así recargar no invalida el que ya se mandó.
 */
export function EnlaceIngreso({
  alumnoId,
  nombre,
  hayPendiente,
  generarAlAbrir = false,
}: {
  alumnoId: string;
  nombre: string;
  hayPendiente: boolean;
  generarAlAbrir?: boolean;
}) {
  const [enlace, setEnlace] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copiado, setCopiado] = useState(false);
  const [pendiente, iniciar] = useTransition();

  const generar = () =>
    iniciar(async () => {
      setError(null);
      setCopiado(false);
      const r = await crearEnlaceIngreso(alumnoId);
      if (r.enlace) setEnlace(r.enlace);
      else setError(r.error ?? "No se pudo generar el enlace.");
    });

  const raiz = useRef<HTMLDivElement>(null);
  const yaGenerado = useRef(false);
  useEffect(() => {
    if (!generarAlAbrir || hayPendiente || yaGenerado.current) return;
    yaGenerado.current = true;
    raiz.current?.scrollIntoView({ block: "center" });
    generar();
    // Solo al abrir: después manda el botón.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
    const mensaje = `Hola ${nombre}, antes de empezar llena tu ficha de ingreso aquí: ${enlace}`;
    return (
      <div ref={raiz} className="space-y-2">
        <p className="text-sm text-grafito">Mándale este enlace. Sirve una vez y vence en 7 días.</p>
        <input
          readOnly
          value={enlace}
          aria-label="Enlace de la ficha de ingreso"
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
    <div ref={raiz} className="space-y-2">
      <button type="button" disabled={pendiente} onClick={generar} className={clasesBoton(hayPendiente ? "secundario" : "primario", "h-9 text-sm")}>
        <Link2 aria-hidden className="size-4" />
        {pendiente ? "Generando…" : hayPendiente ? "Generar un enlace nuevo" : "Generar enlace"}
      </button>
      {hayPendiente && <p className="text-xs text-tenue">El enlace anterior dejará de servir.</p>}
      {error && <p className="text-sm text-peligro">{error}</p>}
    </div>
  );
}
