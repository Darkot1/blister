"use client";

import { useEffect, useRef } from "react";

/**
 * Marca el bloque con `data-revela` al llegar a la pantalla, una vez; las piezas `.rv` y `.rv-trazo`
 * animan con CSS. Solo se esconde si empezó fuera de la vista, y nunca con movimiento reducido o sin JS.
 */
export function Revela({ className, children, como: Etiqueta = "div" }: { className?: string; children: React.ReactNode; como?: "div" | "section" }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const nodo = ref.current;
    // `data-sin-revelar` en un ancestro (la vista previa del editor): ahí todo debe verse siempre.
    if (!nodo || nodo.closest("[data-sin-revelar]") || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // Ya está (aunque sea en parte) a la vista al cargar: se queda como vino, sin esconderse.
    if (nodo.getBoundingClientRect().top < window.innerHeight) return;
    nodo.dataset.revela = "espera";
    const observador = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        nodo.dataset.revela = "visto";
        observador.disconnect();
      },
      // Se revela un poco después de asomar: al verlo ya va en camino, no terminó fuera de la vista.
      { rootMargin: "0px 0px -10% 0px" },
    );
    observador.observe(nodo);
    return () => observador.disconnect();
  }, []);

  return (
    <Etiqueta ref={ref} className={className}>
      {children}
    </Etiqueta>
  );
}
