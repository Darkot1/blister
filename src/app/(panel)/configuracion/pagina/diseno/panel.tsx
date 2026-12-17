"use client";

import type { Diseno } from "@/lib/pagina-publica/contenido";
import { ColorPrincipal } from "./color";
import { OrdenSecciones } from "./orden";
import { EstiloPortada } from "./portada";

/**
 * Personalización de la página pública: orden, ancho y visibilidad de las secciones en una rejilla de
 * dos columnas (arrastrando o con el teclado), color principal, estilo y fondo de la portada y texto
 * del botón. Todo se ve al instante en la vista previa.
 */
export function PanelDiseno({
  diseno,
  errores,
  alCambiar,
}: {
  diseno: Diseno;
  errores: Record<string, string[] | undefined>;
  /** Recibe una función sobre el diseño vigente: varios cambios seguidos no se pisan. */
  alCambiar: (cambio: (actual: Diseno) => Diseno) => void;
}) {
  const cambiar = <K extends keyof Diseno>(campo: K, valor: Diseno[K] | ((actual: Diseno[K]) => Diseno[K])) =>
    alCambiar((d) => ({ ...d, [campo]: typeof valor === "function" ? (valor as (a: Diseno[K]) => Diseno[K])(d[campo]) : valor }));

  return (
    <div className="space-y-4">
      <OrdenSecciones secciones={diseno.secciones} alCambiar={(cambio) => cambiar("secciones", cambio)} />
      <ColorPrincipal acento={diseno.acento} error={errores["diseno.acento"]?.[0]} alCambiar={(valor) => cambiar("acento", valor)} />
      <EstiloPortada diseno={diseno} errores={errores} alCambiar={cambiar} />
    </div>
  );
}
