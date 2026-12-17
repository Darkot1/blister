"use client";

import { Check, Pipette } from "lucide-react";
import { m } from "motion/react";
import { CabeceraTarjeta, Tarjeta } from "@/components/ui/tarjeta";
import { COLORES, contrasteBajo, textoSobre } from "@/lib/pagina-publica/contenido";

export function ColorPrincipal({ acento, error, alCambiar }: { acento: string; error?: string; alCambiar: (valor: string) => void }) {
  const propio = !COLORES.some((c) => c.valor === acento);

  return (
  <Tarjeta className="overflow-hidden">
    <section aria-labelledby="dis-color">
      <CabeceraTarjeta id="dis-color" titulo="Color principal" />
      <div className="p-4">
        <p className="mb-3 text-sm text-tenue">Botones, números y detalles de la página.</p>
        <div role="radiogroup" aria-label="Color principal" className="flex flex-wrap items-center gap-2.5">
          {COLORES.map((c) => (
            <button
              key={c.valor}
              type="button"
              role="radio"
              aria-checked={acento === c.valor}
              aria-label={c.nombre}
              title={c.nombre}
              onClick={() => alCambiar(c.valor)}
              style={{ backgroundColor: c.valor }}
              className="grid size-9 place-items-center rounded-[var(--radius-control)] ring-offset-2 ring-offset-superficie transition-[transform,box-shadow] duration-150 ease-salida hover:scale-110 active:scale-95 aria-checked:ring-2 aria-checked:ring-tinta"
            >
              {acento === c.valor && (
                <m.span initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", duration: 0.3, bounce: 0.3 }}>
                  <Check aria-hidden className="size-4 text-white" />
                </m.span>
              )}
            </button>
          ))}
          {/* Color propio: el selector del sistema dentro de un círculo. */}
          <label
            title="Otro color"
            style={propio ? { backgroundColor: acento } : undefined}
            className={`relative grid size-9 cursor-pointer place-items-center rounded-[var(--radius-control)] border border-dashed border-linea-fuerte ring-offset-2 ring-offset-superficie has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-acento ${
              propio ? "border-transparent ring-2 ring-tinta" : ""
            }`}
          >
            <Pipette aria-hidden className={`size-4 ${propio ? "" : "text-tenue"}`} style={{ color: propio ? textoSobre(acento) : undefined }} />
            <input name="acento_personalizado"
              type="color"
              value={acento}
              onChange={(e) => alCambiar(e.target.value)}
              aria-label="Elegir otro color"
              className="absolute inset-0 cursor-pointer opacity-0"
            />
          </label>
        </div>
        {contrasteBajo(acento) && (
          <p role="status" className="mt-2 text-sm text-aviso">
            Poco contraste: con este color los números y detalles se leerán mal. Los botones ajustan su texto solos.
          </p>
        )}
        {error && <p className="mt-2 text-sm text-peligro">{error}</p>}
      </div>
    </section>
  </Tarjeta>
  );
}
