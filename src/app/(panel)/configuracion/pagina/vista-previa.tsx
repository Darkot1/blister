"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Monitor, Smartphone } from "lucide-react";
import { m, useReducedMotion } from "motion/react";
import { claseControl } from "@/components/ui/campo";
import { CURVA_SALIDA } from "@/components/ui/movimiento";
import { claseSegmento } from "@/components/ui/tarjeta";
import type { Paso } from "./modelo";

/** Dónde está, en la vista previa, lo que se edita en cada paso (la vista previa lo lleva a la vista). */
const DESTINO_PASO: Record<Paso, string[]> = {
  portada: ["#portada"],
  oferta: ["#titulo-metodos", "#titulo-sobre"],
  confianza: ["#titulo-testimonios", "#titulo-sobre"],
  contacto: ["#llamada", "#empezar"],
  diseno: ["#portada"],
  publicar: ["#portada"],
};

/** El formulario en la vista previa: se ve igual pero no envía nada. */
export function FormularioDeMuestra() {
  return (
    <div aria-hidden className="space-y-4">
      <div className="grid grid-cols-2 rounded-[var(--radius-control)] bg-hueso p-1">
        <span className={`${claseSegmento(true)} inline-flex items-center justify-center`}>Quiero entrenar</span>
        <span className={`${claseSegmento(false)} inline-flex items-center justify-center`}>Tengo una pregunta</span>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {["Nombre", "Apellidos", "Correo", "Teléfono o WhatsApp"].map((e) => (
          <div key={e}>
            <p className="mb-1.5 text-sm font-medium">{e}</p>
            <div className={claseControl} />
          </div>
        ))}
      </div>
      <div className="h-11 rounded-[var(--radius-control)] bg-acento" />
    </div>
  );
}

/** La misma página que verá el visitante, a escala, dentro de un marco de navegador. Sigue al paso que se edita. */
export function VistaPrevia({ paso, oculta, enlace, children }: { paso: Paso; oculta: boolean; enlace: string; children: ReactNode }) {
  const [dispositivo, setDispositivo] = useState<"computador" | "celular">("computador");
  const previa = useRef<HTMLDivElement>(null);
  const quieto = useReducedMotion();

  useEffect(() => {
    const caja = previa.current;
    if (!caja || caja.offsetParent === null) return;
    const destino = DESTINO_PASO[paso].map((sel) => caja.querySelector<HTMLElement>(sel)).find(Boolean);
    const arriba = destino ? destino.getBoundingClientRect().top - caja.getBoundingClientRect().top + caja.scrollTop - 12 : 0;
    caja.scrollTo({ top: paso === "portada" || paso === "diseno" || paso === "publicar" ? 0 : Math.max(0, arriba), behavior: quieto ? "auto" : "smooth" });
  }, [paso, oculta, dispositivo, quieto]);

  return (
    <div className={`min-w-0 lg:sticky lg:top-6 ${oculta ? "hidden lg:block" : ""}`}>
      <div className="mb-2 hidden items-center justify-between gap-3 lg:flex">
        <p className="etiqueta inline-flex items-center gap-2">
          <span aria-hidden className="size-1.5 rounded-[var(--radius-control)] bg-exito" />
          Vista previa en vivo
        </p>
        <div role="group" aria-label="Ver como" className="relative grid grid-cols-2 rounded-[var(--radius-control)] bg-hueso p-0.5">
          <span
            aria-hidden
            className={`absolute inset-y-0.5 left-0.5 w-[calc(50%-0.125rem)] rounded-[calc(var(--radius-control)-2px)] bg-superficie ring-1 ring-linea transition-transform duration-300 ease-salida ${
              dispositivo === "celular" ? "translate-x-full" : ""
            }`}
          />
          {(["computador", "celular"] as const).map((d) => {
            const Icono = d === "computador" ? Monitor : Smartphone;
            return (
              <button
                key={d}
                type="button"
                aria-pressed={dispositivo === d}
                onClick={() => setDispositivo(d)}
                className={`relative inline-flex h-7 items-center justify-center gap-1.5 rounded-[var(--radius-control)] px-3 text-xs transition-[color,transform] duration-200 ease-salida active:scale-[0.96] ${
                  dispositivo === d ? "font-medium text-tinta" : "text-tenue hover:text-tinta"
                }`}
              >
                <Icono aria-hidden className="size-3.5" /> {d === "computador" ? "Computador" : "Celular"}
              </button>
            );
          })}
        </div>
      </div>
      <div className={`overflow-hidden border border-linea bg-hueso/40 shadow-filo ${dispositivo === "celular" ? "rounded-[1.75rem] lg:mx-auto lg:max-w-[26rem]" : "rounded-[var(--radius-elevada)]"}`}>
        {/* Barra de navegador: la dirección real del enlace, para leerla como la página publicada. */}
        <div aria-hidden className="hidden items-center gap-3 border-b border-linea px-4 py-2.5 lg:flex">
          {dispositivo === "computador" && (
            <span className="flex gap-1.5">
              <span className="size-2.5 rounded-[var(--radius-control)] bg-linea-fuerte/50" />
              <span className="size-2.5 rounded-[var(--radius-control)] bg-linea-fuerte/50" />
              <span className="size-2.5 rounded-[var(--radius-control)] bg-linea-fuerte/50" />
            </span>
          )}
          <span className="min-w-0 flex-1 truncate rounded-[var(--radius-control)] bg-fondo/70 px-3 py-1 text-center text-xs text-tenue tabular-nums">
            {enlace.replace(/^https?:\/\//, "")}
          </span>
        </div>
        <div ref={previa} data-sin-revelar className="bg-fondo [contain:paint] lg:max-h-[calc(100dvh-9.5rem)] lg:overflow-y-auto lg:overscroll-contain">
          {/* Al cambiar de dispositivo la página se funde (no se estira): no hay un ancho intermedio que mirar. */}
          <m.div
            key={dispositivo}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.25, ease: CURVA_SALIDA }}
            className={`pointer-events-none origin-top ${dispositivo === "celular" ? "lg:[zoom:0.9]" : "lg:[zoom:0.62]"}`}
            aria-label="Vista previa de la página pública"
            role="img"
          >
            {children}
          </m.div>
        </div>
      </div>
    </div>
  );
}
