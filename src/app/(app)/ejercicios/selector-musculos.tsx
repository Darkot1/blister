"use client";

import { useOptimistic, useTransition } from "react";
import { useRouter } from "next/navigation";
import { RotateCcw, X } from "lucide-react";
import { MapaCorporal, type MusculoMapa } from "@/components/anatomia/mapa-corporal";
import { SLUGS_DIBUJADOS } from "@/components/anatomia/trazos";
import { claseSelector } from "@/components/ui/campo";

/**
 * Biblioteca de ejercicios con el mapa a la izquierda y, sobre la lista, la barra de filtros:
 * músculos profundos, músculos elegidos y tipos; debajo, el material disponible. La selección vive en la URL (?m=slug,slug) para
 * que la búsqueda sea compartible; mapa y barra comparten el mismo estado optimista.
 */
export function ExploradorEjercicios({
  musculos,
  seleccionados,
  busqueda,
  tipos,
  equipo,
  children,
}: {
  musculos: MusculoMapa[];
  seleccionados: string[];
  /** Cuadro de búsqueda (servidor). */
  busqueda: React.ReactNode;
  /** Filtros por tipo (servidor). */
  tipos: React.ReactNode;
  /** Filtro por material disponible (servidor). */
  equipo?: React.ReactNode;
  /** La lista de resultados (servidor). */
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [, iniciar] = useTransition();
  const [optimistas, setOptimistas] = useOptimistic(seleccionados);
  const nombre = new Map(musculos.map((m) => [m.slug, m.nombre]));
  const profundos = musculos.filter((m) => !SLUGS_DIBUJADOS.has(m.slug));

  const aplicar = (siguientes: string[]) => {
    iniciar(() => {
      setOptimistas(siguientes);
      const parametros = new URLSearchParams(window.location.search);
      if (siguientes.length) parametros.set("m", siguientes.join(","));
      else parametros.delete("m");
      parametros.delete("pagina"); // la lista cambia: vuelve a la primera página
      const consulta = parametros.toString();
      router.replace(consulta ? `/ejercicios?${consulta}` : "/ejercicios", { scroll: false });
    });
  };

  const alternar = (slug: string) =>
    aplicar(optimistas.includes(slug) ? optimistas.filter((s) => s !== slug) : [...optimistas, slug]);

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[20rem_minmax(0,1fr)]">
      {/* En escritorio el mapa se queda a la vista y, si no cabe, se desplaza dentro de su panel. */}
      <aside
        aria-label="Buscar por músculo"
        className="rounded-[var(--radius-tarjeta)] bg-superficie ring-1 ring-linea lg:sticky lg:top-8 lg:max-h-[calc(100dvh-4rem)] lg:overflow-y-auto lg:overscroll-contain"
      >
        <div className="flex min-h-11 items-center justify-between gap-3 border-b border-linea px-4">
          <p className="font-mono text-xs font-semibold tracking-[0.06em] text-grafito uppercase">Mapa muscular</p>
          <p className="cifra text-xs text-tenue">
            {optimistas.length ? `${optimistas.length} ${optimistas.length === 1 ? "elegido" : "elegidos"}` : "Ninguno"}
          </p>
        </div>
        <div className="p-4">
        <MapaCorporal musculos={musculos} seleccionados={optimistas} alAlternar={alternar} mostrarProfundos={false} />
        </div>
      </aside>

      <div className="min-w-0">
        {busqueda}

        {/* Músculos (profundos y elegidos) a la izquierda de los tipos: todo filtro queda a la vista. */}
        <div className="mb-5 flex flex-wrap items-center gap-1.5">
          {profundos.length > 0 && (
            <div>
              <label htmlFor="musculo-profundo" className="sr-only">Añadir un músculo profundo</label>
              <select
                id="musculo-profundo"
                value=""
                onChange={(e) => e.target.value && alternar(e.target.value)}
                className={`${claseSelector.replace("w-full", "w-auto").replace("h-10", "h-8")} text-sm`}
              >
                <option value="">Músculos profundos</option>
                {profundos.map((m) => (
                  <option key={m.slug} value={m.slug} disabled={optimistas.includes(m.slug)}>
                    {m.nombre}
                  </option>
                ))}
              </select>
            </div>
          )}

          {optimistas.length > 0 && (
            <ul aria-label="Músculos elegidos" className="contents">
              <li>
                <button
                  type="button"
                  onClick={() => aplicar([])}
                  aria-label="Quitar todos los músculos elegidos"
                  className="tactil inline-flex h-8 items-center gap-1.5 rounded-[var(--radius-chip)] border border-dashed border-linea-fuerte/70 bg-superficie px-2.5 text-sm text-tenue transition-[color,background-color,border-color,transform] duration-150 ease-salida hover:border-peligro/40 hover:bg-peligro/[0.06] hover:text-peligro active:scale-[0.97]"
                >
                  <RotateCcw aria-hidden className="size-3.5" />
                  Limpiar
                </button>
              </li>
              {optimistas.map((slug) => (
                <li key={slug}>
                  <button
                    type="button"
                    onClick={() => alternar(slug)}
                    aria-label={`Quitar ${nombre.get(slug) ?? slug}`}
                    className="tactil inline-flex h-8 items-center gap-1 rounded-[var(--radius-chip)] bg-tinta pr-2 pl-2.5 text-sm font-medium text-sobre-tinta transition-[opacity,transform] duration-150 ease-salida hover:opacity-85 active:scale-[0.97]"
                  >
                    {nombre.get(slug) ?? slug}
                    <X aria-hidden className="size-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}

          <span aria-hidden className="mx-1.5 hidden h-6 w-px bg-linea sm:block" />
          {tipos}
        </div>

        {equipo}

        {optimistas.length === 0 && (
          <p className="-mt-2 mb-4 text-sm text-tenue">
            Elige músculos en el mapa (o un músculo profundo) para ver los ejercicios sugeridos.
          </p>
        )}

        {children}
      </div>
    </div>
  );
}
