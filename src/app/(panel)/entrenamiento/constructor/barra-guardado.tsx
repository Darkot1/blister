"use client";

import type { ReactNode } from "react";
import { Save } from "lucide-react";
import { Aviso } from "@/components/ui/aviso";
import { Boton } from "@/components/ui/boton";

function textoEstado({ guardando, sucio, guardado, existe, esPlan }: { guardando: boolean; sucio: boolean; guardado: boolean; existe: boolean; esPlan: boolean }) {
  if (guardando) return "Guardando…";
  if (sucio) return "Cambios sin guardar";
  if (guardado) return esPlan ? "Guardado" : "Guardada";
  return existe ? "Sin cambios" : "Aún no la guardas";
}

export function BarraGuardado({
  error,
  guardando,
  sucio,
  guardado,
  existe,
  esPlan,
  dias,
  ejercicios,
  asignar,
  alGuardar,
}: {
  error: string | null;
  guardando: boolean;
  sucio: boolean;
  guardado: boolean;
  existe: boolean;
  esPlan: boolean;
  dias: number;
  ejercicios: number;
  asignar?: ReactNode;
  alGuardar: () => void;
}) {
  return (
    <div className="sticky bottom-[var(--alto-barra-inferior)] z-20 -mx-4 border-t border-linea bg-fondo/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6 lg:mx-0 lg:rounded-[var(--radius-tarjeta)] lg:border lg:bg-superficie/95 lg:px-4 lg:shadow-flotante">
      {error && (
        <div className="mb-3">
          <Aviso>{error}</Aviso>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p role="status" className="flex items-center gap-2 text-sm text-tenue">
          <span aria-hidden className={`size-2 rounded-[1px] ${sucio ? "bg-aviso" : guardado || existe ? "bg-exito" : "bg-tenue/50"}`} />
          {textoEstado({ guardando, sucio, guardado, existe, esPlan })}
          <span className="cifra hidden text-xs sm:inline">
            · {dias} {dias === 1 ? "día" : "días"} · {ejercicios} ejercicios
          </span>
        </p>
        {/* En el móvil, los dos botones en una sola fila para no tapar el día. */}
        <div className={`w-full gap-2 sm:flex sm:w-auto sm:flex-wrap ${asignar ? "grid grid-cols-2" : "flex"}`}>
          {asignar}
          <Boton type="button" onClick={alGuardar} disabled={guardando || (!sucio && existe)} title="Ctrl + S" className="max-sm:flex-1">
            <Save aria-hidden className="size-4" />
            {guardando ? (
              "Guardando…"
            ) : existe ? (
              <>
                Guardar<span className="hidden sm:inline"> cambios</span>
              </>
            ) : (
              "Guardar rutina"
            )}
          </Boton>
        </div>
      </div>
    </div>
  );
}
