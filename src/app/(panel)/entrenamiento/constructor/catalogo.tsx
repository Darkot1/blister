"use client";

import { useMemo, useState, type Ref } from "react";
import { Check, ChevronDown, Plus, RotateCcw, Search, Sparkles, TriangleAlert, X } from "lucide-react";
import { MapaCorporal, type RolMuscular } from "@/components/anatomia/mapa-corporal";
import { MiniaturaMusculos } from "@/components/anatomia/miniatura-musculos";
import { claseControl, claseSelector } from "@/components/ui/campo";
import { claseSegmentado, claseSegmento } from "@/components/ui/tarjeta";
import { rankearEjercicios } from "@/lib/ejercicios/ranking";
import { ETIQUETA_TIPO } from "@/lib/ejercicios/etiquetas";
import { ATAJOS_EQUIPO, atajoActivo, contarPorEquipo, sePuedeHacer, slugsDeAtajo } from "@/lib/ejercicios/equipamiento";
import type { Catalogo, EjercicioCatalogo } from "@/lib/entrenamiento/cargar";

/** Minúsculas y sin tildes: "Bíceps" coincide con "biceps". */
const normalizar = (texto: string) => texto.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

const POR_TANDA = 30;

const claseChipEquipo = (activo: boolean, extra = "") =>
  `tactil inline-flex h-7 items-center gap-1 rounded-[var(--radius-chip)] border px-2 text-xs transition-[color,background-color,border-color,transform] duration-150 ease-salida active:scale-[0.97] ${extra} ${
    activo
      ? "border-tinta bg-tinta font-semibold text-sobre-tinta"
      : "border-linea bg-superficie text-grafito hover:border-linea-fuerte hover:text-tinta"
  }`;

/**
 * Buscador de ejercicios del constructor. Por nombre (con filtros de tipo y de material) o por músculo:
 * en el mapa se eligen músculos y la lista se ordena por relevancia, como en la biblioteca.
 */
export function CatalogoEjercicios({
  catalogo,
  principalesDe,
  resaltadosDe,
  avisoDe,
  sugerencia,
  enDia,
  destino,
  alAnadir,
  refBusqueda,
}: {
  catalogo: Catalogo;
  principalesDe: Map<string, string>;
  resaltadosDe: (ejercicioId: string) => Record<string, RolMuscular>;
  /** Condición activa del alumno que carga el ejercicio (solo al editar un plan). */
  avisoDe?: (ejercicioId: string) => { nivel: "aviso" | "peligro"; texto: string } | null;
  /** Músculos que sugiere el nombre del día abierto ("Empuje" → pecho, hombro, tríceps). */
  sugerencia: { dia: string; musculos: string[] } | null;
  /** Cuántas veces está cada ejercicio en el día abierto. */
  enDia: Map<string, number>;
  /** Aviso del bloque que recibe los ejercicios, si el entrenador eligió uno (lo pinta el constructor). */
  destino: React.ReactNode;
  alAnadir: (ejercicio: EjercicioCatalogo) => void;
  refBusqueda?: Ref<HTMLInputElement>;
}) {
  const [q, setQ] = useState("");
  const [modo, setModo] = useState<"nombre" | "musculo">("nombre");
  const [tipo, setTipo] = useState("");
  const [musculos, setMusculos] = useState<string[]>([]);
  const [limite, setLimite] = useState(POR_TANDA);
  const [equipo, setEquipo] = useState<string[]>([]);
  const [verEquipo, setVerEquipo] = useState(false);

  const activos = useMemo(() => catalogo.ejercicios.filter((e) => e.activo), [catalogo.ejercicios]);
  const equipoDe = useMemo(() => new Map(Object.entries(catalogo.equipoDe)), [catalogo.equipoDe]);
  const slugsEquipo = useMemo(() => new Set(catalogo.equipamiento.map((e) => e.slug)), [catalogo.equipamiento]);
  const cuentaEquipo = useMemo(
    () => contarPorEquipo(activos.filter((e) => !tipo || e.tipo === tipo), equipoDe, equipo, [...slugsEquipo]),
    [activos, tipo, equipoDe, equipo, slugsEquipo],
  );
  const atajo = atajoActivo(equipo, slugsEquipo);
  const elegirEquipo = (siguiente: string[]) => {
    setEquipo(siguiente);
    setLimite(POR_TANDA);
  };
  const tipos = useMemo(() => Object.keys(ETIQUETA_TIPO).filter((t) => activos.some((e) => e.tipo === t)), [activos]);
  const nombreMusculo = useMemo(() => new Map(catalogo.musculos.map((m) => [m.slug, m.nombre])), [catalogo.musculos]);

  const resultados = useMemo(() => {
    const texto = normalizar(q.trim());
    const disponibles = new Set(equipo);
    const filtrados = activos.filter(
      (e) =>
        (!tipo || e.tipo === tipo) &&
        (!texto || normalizar(e.nombre).includes(texto)) &&
        sePuedeHacer(equipoDe.get(e.id), disponibles),
    );
    if (modo === "musculo" && musculos.length) {
      return rankearEjercicios(filtrados, catalogo.relaciones, musculos).map((s) => s.ejercicio);
    }
    return filtrados;
  }, [activos, q, tipo, modo, musculos, catalogo.relaciones, equipo, equipoDe]);

  const alternarMusculo = (slug: string) => {
    setMusculos((m) => (m.includes(slug) ? m.filter((s) => s !== slug) : [...m, slug]));
    setLimite(POR_TANDA);
  };

  const sinMusculos = modo === "musculo" && musculos.length === 0;
  const musculosSugeridos = sugerencia?.musculos.filter((m) => nombreMusculo.has(m)) ?? [];
  const usandoSugerencia =
    modo === "musculo" && musculosSugeridos.length > 0 && musculosSugeridos.length === musculos.length && musculosSugeridos.every((m) => musculos.includes(m));

  return (
    <div className="flex min-h-0 flex-col">
      <div className="space-y-3 border-b border-linea p-4">
        {destino}
        <label className="relative block">
          <span className="sr-only">Buscar ejercicio por nombre</span>
          <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-tenue" />
          <input name="buscar_ejercicio"
            ref={refBusqueda}
            type="search"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setLimite(POR_TANDA);
            }}
            placeholder="Buscar ejercicio"
            autoComplete="off"
            className={`${claseControl} pl-9`}
          />
        </label>
        <div className="flex flex-wrap items-center gap-2">
          <div className={claseSegmentado} role="group" aria-label="Cómo buscar">
            <button type="button" aria-pressed={modo === "nombre"} onClick={() => setModo("nombre")} className={claseSegmento(modo === "nombre")}>
              Lista
            </button>
            <button type="button" aria-pressed={modo === "musculo"} onClick={() => setModo("musculo")} className={claseSegmento(modo === "musculo")}>
              Por músculo
            </button>
          </div>
          <label htmlFor="catalogo-tipo" className="sr-only">
            Tipo de ejercicio
          </label>
          <select
            id="catalogo-tipo"
            value={tipo}
            onChange={(e) => {
              setTipo(e.target.value);
              setLimite(POR_TANDA);
            }}
            className={`${claseSelector.replace("w-full", "min-w-40 flex-1").replace("h-10", "h-9")} text-sm`}
          >
            <option value="">Todos los tipos</option>
            {tipos.map((t) => (
              <option key={t} value={t}>
                {ETIQUETA_TIPO[t]}
              </option>
            ))}
          </select>
        </div>

        {slugsEquipo.size > 0 && (
          <div role="group" aria-label="Material disponible">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="etiqueta mr-0.5">Material</span>
              <button type="button" aria-pressed={!equipo.length} onClick={() => elegirEquipo([])} className={claseChipEquipo(!equipo.length)}>
                Cualquiera
              </button>
              {ATAJOS_EQUIPO.map((a) => {
                const slugs = slugsDeAtajo(a, slugsEquipo);
                if (!slugs.length) return null;
                const activo = atajo?.clave === a.clave;
                return (
                  <button key={a.clave} type="button" aria-pressed={activo} onClick={() => elegirEquipo(activo ? [] : slugs)} className={claseChipEquipo(activo)}>
                    {a.etiqueta}
                  </button>
                );
              })}
              <button
                type="button"
                aria-expanded={verEquipo}
                aria-controls="catalogo-equipo"
                onClick={() => setVerEquipo((v) => !v)}
                className={claseChipEquipo(false, "border-dashed")}
              >
                {equipo.length && !atajo ? `${equipo.length} ${equipo.length === 1 ? "elegido" : "elegidos"}` : "Elegir"}
                <ChevronDown aria-hidden className={`size-3 transition-transform duration-150 ease-salida ${verEquipo ? "rotate-180" : ""}`} />
              </button>
            </div>
            {verEquipo && (
              <ul id="catalogo-equipo" className="mt-2 flex flex-wrap gap-1.5">
                {catalogo.equipamiento.map(({ slug, nombre }) => {
                  const activo = equipo.includes(slug);
                  return (
                    <li key={slug}>
                      <button
                        type="button"
                        aria-pressed={activo}
                        onClick={() => elegirEquipo(activo ? equipo.filter((s) => s !== slug) : [...equipo, slug])}
                        className={claseChipEquipo(activo)}
                      >
                        {activo && <Check aria-hidden className="size-3" />}
                        {nombre}
                        <span className={`cifra text-[0.625rem] ${activo ? "opacity-60" : "text-tenue"}`}>{cuentaEquipo.get(slug) ?? 0}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}

        {sugerencia && musculosSugeridos.length > 0 && !usandoSugerencia && (
          <button
            type="button"
            onClick={() => {
              setModo("musculo");
              setMusculos(musculosSugeridos);
              setLimite(POR_TANDA);
            }}
            className="flex w-full items-center gap-2.5 rounded-[var(--radius-control)] border border-dashed border-linea-fuerte/70 bg-hueso/40 px-3 py-2 text-left text-sm transition-[border-color,background-color,transform] duration-150 ease-salida hover:border-linea-fuerte hover:bg-hueso/70 active:scale-[0.98]"
          >
            <Sparkles aria-hidden className="size-4 shrink-0 text-tenue" />
            <span className="min-w-0 flex-1">
              <span className="block font-medium">Ejercicios para «{sugerencia.dia}»</span>
              <span className="block truncate text-xs text-tenue">
                {musculosSugeridos.map((m) => nombreMusculo.get(m)).join(", ")}
              </span>
            </span>
          </button>
        )}

        {modo === "musculo" && (
          <div>
            <MapaCorporal musculos={catalogo.musculos} seleccionados={musculos} alAlternar={alternarMusculo} className="mx-auto max-w-64" />
            {musculos.length > 0 && (
              <ul aria-label="Músculos elegidos" className="mt-2 flex flex-wrap gap-1.5">
                <li>
                  <button
                    type="button"
                    onClick={() => setMusculos([])}
                    className="tactil inline-flex h-7 items-center gap-1 rounded-[var(--radius-chip)] border border-dashed border-linea-fuerte/70 px-2 text-xs text-tenue transition-colors duration-150 hover:text-tinta"
                  >
                    <RotateCcw aria-hidden className="size-3" /> Limpiar
                  </button>
                </li>
                {musculos.map((slug) => (
                  <li key={slug}>
                    <button
                      type="button"
                      onClick={() => alternarMusculo(slug)}
                      aria-label={`Quitar ${nombreMusculo.get(slug) ?? slug}`}
                      className="tactil inline-flex h-7 items-center gap-1 rounded-[var(--radius-chip)] bg-tinta pr-1.5 pl-2.5 text-xs font-medium text-sobre-tinta transition-[opacity,transform] duration-150 hover:opacity-85 active:scale-[0.97]"
                    >
                      {nombreMusculo.get(slug) ?? slug}
                      <X aria-hidden className="size-3" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      {sinMusculos ? (
        <p className="trama m-4 rounded-[var(--radius-control)] border border-dashed border-linea-fuerte/60 p-4 text-sm text-tenue">Toca los músculos que quieres trabajar y te sugerimos ejercicios, los más completos primero.</p>
      ) : resultados.length === 0 ? (
        <p className="trama m-4 rounded-[var(--radius-control)] border border-dashed border-linea-fuerte/60 p-4 text-sm text-tenue">Ningún ejercicio coincide. Prueba con otro nombre o quita filtros.</p>
      ) : (
        <>
          <p className="flex items-center justify-between border-b border-linea bg-hueso/50 px-4 py-1.5">
            <span className="etiqueta">{modo === "musculo" ? "Sugeridos, más completos primero" : "Ejercicios"}</span>
            <span className="cifra text-xs text-tenue">{resultados.length}</span>
          </p>
          <ul className="divide-y divide-linea">
            {resultados.slice(0, limite).map((e) => {
              const veces = enDia.get(e.id) ?? 0;
              const aviso = avisoDe?.(e.id);
              return (
                <li key={e.id}>
                  <button
                    type="button"
                    onClick={() => alAnadir(e)}
                    className="group flex w-full items-center gap-3 px-4 py-2 text-left transition-colors duration-150 hover:bg-hueso/40 focus-visible:bg-hueso/40"
                  >
                    <MiniaturaMusculos resaltados={resaltadosDe(e.id)} className="h-10 w-9" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{e.nombre}</span>
                      <span className="block truncate text-xs text-tenue">
                        {principalesDe.get(e.id) || ETIQUETA_TIPO[e.tipo]}
                      </span>
                    </span>
                    {aviso && (
                      <span title={`Carga una zona con condición: ${aviso.texto}`} className={`shrink-0 ${aviso.nivel === "peligro" ? "text-peligro" : "text-aviso"}`}>
                        <TriangleAlert aria-hidden className="size-4" />
                        <span className="sr-only">Carga una zona con condición: {aviso.texto}</span>
                      </span>
                    )}
                    {veces > 0 && (
                      <span className="cifra inline-flex shrink-0 items-center gap-0.5 text-xs text-exito" title="Ya está en este día">
                        <Check aria-hidden className="size-3.5" />
                        <span className="sr-only">Ya está en este día</span>
                        {veces > 1 ? `×${veces}` : ""}
                      </span>
                    )}
                    <span
                      aria-hidden
                      className="grid size-8 shrink-0 place-items-center rounded-[var(--radius-control)] border border-linea-fuerte/70 text-tenue transition-[color,background-color,border-color,transform] duration-150 ease-salida group-hover:border-tinta group-hover:bg-tinta group-hover:text-sobre-tinta group-active:scale-[0.94]"
                    >
                      <Plus className="size-4" />
                    </span>
                    <span className="sr-only">Añadir</span>
                  </button>
                </li>
              );
            })}
          </ul>
          {resultados.length > limite && (
            <button
              type="button"
              onClick={() => setLimite(limite + POR_TANDA)}
              className="min-h-11 w-full border-t border-linea px-4 py-2.5 text-sm font-medium text-tenue transition-colors duration-150 hover:bg-hueso/40 hover:text-tinta"
            >
              Mostrar más <span className="cifra">({resultados.length - limite})</span>
            </button>
          )}
        </>
      )}
    </div>
  );
}
