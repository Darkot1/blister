import { useSyncExternalStore } from "react";
import { etiquetaDia, partesLocales } from "@/lib/calendario";

/** Minuto actual en Bogotá; null en el servidor para no desajustar la hidratación. */
function useAhora() {
  return useSyncExternalStore(
    (avisar) => {
      const id = setInterval(avisar, 30_000);
      return () => clearInterval(id);
    },
    () => Math.floor(Date.now() / 60_000),
    () => null,
  );
}

export const pad = (n: number) => String(n).padStart(2, "0");

/** "lun 6" → { semana: "lun", numero: "6" }: el rótulo y la cifra de la cabecera de cada día. */
export const partesDia = (fecha: string) => {
  const [semana, numero] = etiquetaDia(fecha).split(" ");
  return { semana, numero };
};

/** Minuto actual del día en Bogotá y su fecha; null hasta hidratar. */
export function useAhoraLocal() {
  const minuto = useAhora();
  return minuto === null ? null : partesLocales(new Date(minuto * 60_000).toISOString());
}
