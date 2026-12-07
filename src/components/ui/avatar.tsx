import { iniciales } from "@/lib/formato";

// Tintes cálidos de tiza con texto oscuro fijo: se leen igual en modo claro y oscuro.
const FONDOS = ["#efd8c8", "#e4dfd3", "#d5e1d0", "#ead3cf", "#d6dde3", "#eee1bf"];

/** Placa casi cuadrada con las iniciales en la display condensada: una etiqueta de casillero. */
const TAMANOS = {
  sm: "size-8 text-sm rounded-[var(--radius-control)]",
  md: "size-9 text-base rounded-[var(--radius-control)]",
  xl: "size-16 text-[1.75rem] rounded-[var(--radius-tarjeta)]",
};

/** Avatar con iniciales; el fondo sale del id, así cada alumno conserva siempre el suyo. */
export function Avatar({
  id,
  nombres,
  apellidos,
  tamano = "md",
}: {
  id: string;
  nombres: string;
  apellidos: string;
  tamano?: keyof typeof TAMANOS;
}) {
  let suma = 0;
  for (const c of id) suma = (suma * 31 + c.charCodeAt(0)) >>> 0;
  return (
    <span
      aria-hidden
      className={`grid shrink-0 place-items-center font-display font-extrabold tracking-[0.02em] uppercase ${TAMANOS[tamano]}`}
      // Tinte claro con texto oscuro fijo: se lee igual en los dos temas.
      style={{ background: FONDOS[suma % FONDOS.length], color: "#1a1815" }}
    >
      {iniciales(nombres, apellidos)}
    </span>
  );
}
