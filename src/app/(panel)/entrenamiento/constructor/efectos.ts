"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

const CONSULTA_ESCRITORIO = "(min-width: 1024px)";
export const esEscritorio = () => window.matchMedia(CONSULTA_ESCRITORIO).matches;
const suscribirEscritorio = (avisar: () => void) => {
  const consulta = window.matchMedia(CONSULTA_ESCRITORIO);
  consulta.addEventListener("change", avisar);
  return () => consulta.removeEventListener("change", avisar);
};

export const useEscritorio = () => useSyncExternalStore(suscribirEscritorio, esEscritorio, () => true);

/**
 * Con cambios sin guardar avisa antes de cerrar la pestaña y retiene los clics en enlaces internos
 * (menú, barra inferior, migas), que beforeunload no ve. Devuelve la ruta a la que se quería ir.
 */
export function useProtegerSalida(sucio: boolean) {
  const [salirA, setSalirA] = useState<string | null>(null);

  useEffect(() => {
    if (!sucio) return;
    const alSalir = (e: BeforeUnloadEvent) => e.preventDefault();
    const alHacerClic = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const enlace = (e.target as HTMLElement).closest("a");
      if (!enlace || enlace.target === "_blank" || enlace.hasAttribute("download")) return;
      const destino = new URL(enlace.href, location.href);
      if (destino.origin !== location.origin || destino.pathname === location.pathname) return;
      e.preventDefault();
      e.stopPropagation();
      setSalirA(destino.pathname + destino.search + destino.hash);
    };
    window.addEventListener("beforeunload", alSalir);
    document.addEventListener("click", alHacerClic, true);
    return () => {
      window.removeEventListener("beforeunload", alSalir);
      document.removeEventListener("click", alHacerClic, true);
    };
  }, [sucio]);

  return [salirA, setSalirA] as const;
}

/** Ctrl/Cmd + S. */
export function useAtajoGuardar(guardar: () => void) {
  useEffect(() => {
    const alTeclear = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        guardar();
      }
    };
    window.addEventListener("keydown", alTeclear);
    return () => window.removeEventListener("keydown", alTeclear);
  }, [guardar]);
}
