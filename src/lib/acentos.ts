/*
  Colores de señal de la app (Ajustes → Apariencia). Fuente única: de aquí salen las muestras del
  selector, la validación de la acción, el script que lo aplica antes de pintar y el CSS de cada color
  (`cssAcentos`, en el layout raíz). La migración `20261206200000_perfiles_color_acento.sql` repite
  los nombres en su `check`: al añadir uno, añádelo también allí con una migración nueva.

  Cada color tiene un tono para el tema oscuro (`osc`) y otro para el claro (`cla`). Requisitos,
  comprobados como los del naranja: texto tinta encima ≥ 4,5:1, el oscuro sobre el hierro ≥ 4,5:1
  y el claro como texto sobre el papel ≥ 3:1. Nada de rojos: se confundirían con los errores.
*/
export const ACENTOS = [
  { valor: "naranja", nombre: "Naranja", osc: "#ff5a1f", oscHover: "#ff7442", cla: "#e8470f", claHover: "#d23c07" },
  { valor: "ambar", nombre: "Ámbar", osc: "#f5b83d", oscHover: "#f7c75f", cla: "#b47b0e", claHover: "#a06c0a" },
  { valor: "oliva", nombre: "Oliva", osc: "#b5b94a", oscHover: "#c4c76a", cla: "#7f8520", claHover: "#70751b" },
  { valor: "lima", nombre: "Lima", osc: "#a3d93b", oscHover: "#b5e25c", cla: "#5f9419", claHover: "#538214" },
  { valor: "verde", nombre: "Verde", osc: "#3ecf75", oscHover: "#5fdb8d", cla: "#1f9d52", claHover: "#188a47" },
  { valor: "turquesa", nombre: "Turquesa", osc: "#22c3c3", oscHover: "#45d0d0", cla: "#0e9a9a", claHover: "#0b8888" },
  { valor: "cielo", nombre: "Cielo", osc: "#38bdf8", oscHover: "#5ccaf9", cla: "#0d8fd0", claHover: "#0b7fba" },
  { valor: "azul", nombre: "Azul", osc: "#6b8dff", oscHover: "#8aa5ff", cla: "#567af2", claHover: "#3f63de" },
  { valor: "indigo", nombre: "Índigo", osc: "#8b8ff7", oscHover: "#a2a5f9", cla: "#6f6ff0", claHover: "#5f5de6" },
  { valor: "violeta", nombre: "Violeta", osc: "#a78bfa", oscHover: "#b9a2fb", cla: "#9069f2", claHover: "#7b51e6" },
  { valor: "magenta", nombre: "Magenta", osc: "#e879f9", oscHover: "#ed95fa", cla: "#c149d8", claHover: "#ad38c4" },
  { valor: "frambuesa", nombre: "Frambuesa", osc: "#ff5c8a", oscHover: "#ff7aa0", cla: "#e83e6c", claHover: "#d42f5c" },
] as const;

export type Acento = (typeof ACENTOS)[number]["valor"];
export const ACENTO_PREDETERMINADO: Acento = "naranja";

export const esAcento = (v: unknown): v is Acento => typeof v === "string" && ACENTOS.some((a) => a.valor === v);

/**
 * Un bloque por color distinto del naranja (el naranja ya está en `:root` de globals.css).
 * Solo cambia los tonos base: globals.css decide cuál usa cada tema (`--acento: var(--a-osc)` o `--a-cla`).
 */
export const cssAcentos = ACENTOS.filter((a) => a.valor !== ACENTO_PREDETERMINADO)
  .map((a) => `:root[data-acento="${a.valor}"]{--a-osc:${a.osc};--a-osc-hover:${a.oscHover};--a-cla:${a.cla};--a-cla-hover:${a.claHover}}`)
  .join("");
