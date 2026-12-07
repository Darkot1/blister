"use client";

import { useState, useTransition } from "react";
import { Eye, Mail, Phone } from "lucide-react";
import { verContacto } from "../acciones";

/** Chip de contacto: placa de 4 px con filo; el dato, una vez visible, en mono. */
const clasePastilla =
  "tactil inline-flex h-6 max-w-full items-center gap-1.5 rounded-[var(--radius-chip)] border border-linea-fuerte/50 bg-superficie px-2 text-xs transition-[color,border-color,transform] duration-150 ease-salida hover:border-linea-fuerte hover:text-tinta active:scale-[0.97]";

/** Teléfono o correo oculto: se pide al servidor al tocarlo y entonces se muestra como enlace. */
export function ContactoOculto({ alumnoId, campo }: { alumnoId: string; campo: "telefono" | "correo" }) {
  /** undefined = aún oculto; null = el alumno no lo tiene registrado. */
  const [valor, setValor] = useState<string | null | undefined>(undefined);
  const [pendiente, iniciar] = useTransition();
  const Icono = campo === "telefono" ? Phone : Mail;
  const texto = campo === "telefono" ? "teléfono" : "correo";

  if (valor === null) return <span className="inline-flex h-6 items-center rounded-[var(--radius-chip)] border border-dashed border-linea-fuerte/50 px-2 text-xs text-tenue">Sin {texto}</span>;
  if (valor) {
    return (
      <a href={campo === "telefono" ? `tel:${valor}` : `mailto:${valor}`} className={`${clasePastilla} text-tinta`}>
        <Icono aria-hidden className="size-3 shrink-0 text-tenue" />
        <span className="cifra truncate">{valor}</span>
      </a>
    );
  }
  return (
    <button
      type="button"
      disabled={pendiente}
      onClick={() => iniciar(async () => setValor(await verContacto(alumnoId, campo)))}
      className={`${clasePastilla} text-tenue`}
    >
      <Icono aria-hidden className="size-3 shrink-0" />
      {pendiente ? "Cargando…" : `Ver ${texto}`}
      <Eye aria-hidden className="size-3 shrink-0" />
    </button>
  );
}
