import Link from "next/link";
import type { ComponentProps } from "react";

type Variante = "primario" | "secundario" | "fantasma" | "placa" | "peligro";

/*
  Botón de placa: esquinas casi rectas (6 px), texto en semibold y presión física al tocar.
  Solo se transicionan color, fondo, borde y la escala de la presión (nunca `transition-all`).
*/
const base =
  "inline-flex items-center justify-center gap-2 rounded-[var(--radius-control)] px-4 h-10 text-sm font-semibold tracking-[0.005em] transition-[color,background-color,border-color,transform] duration-150 ease-salida active:scale-[0.97] disabled:active:scale-100 disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap select-none [&_svg]:shrink-0";

const variantes: Record<Variante, string> = {
  // Naranja señal con texto en tinta: la única acción con color, una por vista.
  primario: "bg-acento text-sobre-acento hover:bg-acento-hover",
  // Contorno de planilla: borde fuerte que se aclara al pasar.
  secundario: "bg-transparent text-tinta border border-linea-fuerte hover:border-tinta/70 hover:bg-hueso/60",
  fantasma: "text-grafito hover:bg-hueso hover:text-tinta",
  // Placa tiza: destaca sin naranja cuando hay muchos elementos repetidos (el naranja es uno por vista).
  placa: "bg-tinta text-sobre-tinta border border-tinta hover:bg-tinta/85",
  peligro: "bg-transparent text-peligro border border-peligro/45 hover:bg-peligro/[0.08] hover:border-peligro/70",
};

export function clasesBoton(variante: Variante = "primario", extra = "") {
  return `${base} ${variantes[variante]} ${extra}`;
}

export function Boton({
  variante = "primario",
  className = "",
  ...props
}: ComponentProps<"button"> & { variante?: Variante }) {
  return <button className={clasesBoton(variante, className)} {...props} />;
}

export function EnlaceBoton({
  variante = "primario",
  className = "",
  ...props
}: ComponentProps<typeof Link> & { variante?: Variante }) {
  return <Link className={clasesBoton(variante, className)} {...props} />;
}
