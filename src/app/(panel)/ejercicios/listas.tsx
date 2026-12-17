import Link from "next/link";
import { ArrowRight, Search } from "lucide-react";
import { CabeceraTarjeta, Lista, Tarjeta, Vacio as VacioBase } from "@/components/ui/tarjeta";
import { rankearEjercicios, type Rol } from "@/lib/ejercicios/ranking";
import { ETIQUETA_DIFICULTAD, ETIQUETA_TIPO } from "@/lib/ejercicios/etiquetas";
import { NivelDificultad } from "@/components/ui/nivel-dificultad";
import { MiniaturaMusculos } from "@/components/anatomia/miniatura-musculos";

export const POR_PAGINA = 20;
const POR_TIPO_EN_RESUMEN = 5;

type Ejercicio = { id: string; nombre: string; tipo: string; dificultad: string | null };

export function Sugeridos({
  sugerencias,
  inicio,
  total,
  nombreDe,
  trabajaDe,
  pie,
}: {
  sugerencias: ReturnType<typeof rankearEjercicios<Ejercicio>>;
  /** Posición del primero en la lista completa (para numerar entre páginas). */
  inicio: number;
  total: number;
  nombreDe: Map<string, string>;
  trabajaDe: Map<string, Record<string, Rol>>;
  pie: React.ReactNode;
}) {
  if (!total) {
    return (
      <Vacio titulo="Ningún ejercicio trabaja esa combinación" texto="Quita algún músculo, suma material o cambia los filtros de búsqueda." />
    );
  }
  return (
    <section aria-labelledby="titulo-sugeridos">
      <Tarjeta className="overflow-hidden">
        <CabeceraTarjeta id="titulo-sugeridos" titulo="Sugeridos, más completos primero" accion={<span className="cifra text-xs text-tenue">{total}</span>} />
        <Lista ordenada>
          {sugerencias.map(({ ejercicio: e, relevancia, coincidencias }, i) => (
            <li key={e.id} className="grid grid-cols-[1.75rem_auto_minmax(0,1fr)] gap-x-3 gap-y-1 px-4 py-3 sm:grid-cols-[1.75rem_auto_minmax(0,1fr)_auto] sm:items-center">
              <span className="cifra self-start pt-0.5 text-xs text-tenue sm:self-center">{String(inicio + i + 1).padStart(2, "0")}</span>
              <MiniaturaMusculos resaltados={trabajaDe.get(e.id) ?? {}} className="row-span-2 h-11 w-10 sm:row-span-1" />
              <div className="min-w-0">
                <p className="text-sm font-medium">{e.nombre}</p>
                <p className="text-sm text-tenue">
                  {coincidencias.map((c, i) => (
                    <span key={c.slug}>
                      {i > 0 && " · "}
                      <span className={c.rol === "principal" ? "font-medium text-tinta" : ""}>{nombreDe.get(c.slug)}</span>{" "}
                      ({c.rol})
                    </span>
                  ))}
                </p>
              </div>
              <div className="col-start-3 flex items-center gap-4 text-sm text-tenue sm:col-start-auto">
                <span>{ETIQUETA_TIPO[e.tipo]}{e.dificultad ? `, ${ETIQUETA_DIFICULTAD[e.dificultad].toLowerCase()}` : ""}</span>
                <Relevancia valor={relevancia} />
              </div>
            </li>
          ))}
        </Lista>
        {pie}
      </Tarjeta>
    </section>
  );
}

/** Cinco barras, como los discos cargados en una barra. */
function Relevancia({ valor }: { valor: number }) {
  return (
    <span role="img" aria-label={`Relevancia ${valor} de 5`} className="flex items-end gap-0.5">
      {[1, 2, 3, 4, 5].map((n) => (
        <span key={n} className={`w-1.5 rounded-[1px] ${n <= valor ? "bg-tinta" : "bg-tinta/10"}`} style={{ height: 6 + n * 2.5 }} />
      ))}
    </span>
  );
}

/** Sin filtros: un vistazo por tipo (los primeros de cada uno) en lugar de la biblioteca completa. */
export function Resumen({
  ejercicios,
  principales,
  trabajaDe,
  url,
}: {
  ejercicios: Ejercicio[];
  principales: Map<string, string[]>;
  trabajaDe: Map<string, Record<string, Rol>>;
  url: (cambios: { tipo?: string }) => string;
}) {
  const porTipo = Object.keys(ETIQUETA_TIPO)
    .map((tipo) => ({ tipo, lista: ejercicios.filter((e) => e.tipo === tipo) }))
    .filter((g) => g.lista.length);

  if (!porTipo.length) return <Vacio titulo="Aún no hay ejercicios" texto="La biblioteca está vacía." />;

  return (
    <div className="space-y-4">
      {porTipo.map(({ tipo, lista }) => (
        <section key={tipo} aria-labelledby={`tipo-${tipo}`}>
          <Tarjeta className="overflow-hidden">
            <CabeceraTarjeta id={`tipo-${tipo}`} titulo={ETIQUETA_TIPO[tipo]} accion={<span className="cifra text-xs text-tenue">{lista.length}</span>} />
            <FilasEjercicios ejercicios={lista.slice(0, POR_TIPO_EN_RESUMEN)} principales={principales} trabajaDe={trabajaDe} />
            {lista.length > POR_TIPO_EN_RESUMEN && (
              <Link
                href={url({ tipo })}
                scroll={false}
                className="group flex min-h-11 items-center justify-between border-t border-linea bg-hueso/40 px-4 py-2.5 text-sm font-medium text-grafito transition-colors duration-150 hover:bg-hueso/70 hover:text-tinta"
              >
                <span>
                  Ver los <span className="cifra">{lista.length}</span> ejercicios de {ETIQUETA_TIPO[tipo].toLowerCase()}
                </span>
                <ArrowRight aria-hidden className="size-4 transition-transform duration-150 ease-salida group-hover:translate-x-0.5" />
              </Link>
            )}
          </Tarjeta>
        </section>
      ))}
    </div>
  );
}

/** Un tipo o una búsqueda: lista plana paginada. */
export function Listado({
  titulo,
  conEquipo,
  ejercicios,
  total,
  principales,
  trabajaDe,
  pie,
}: {
  titulo: string;
  conEquipo: boolean;
  ejercicios: Ejercicio[];
  total: number;
  principales: Map<string, string[]>;
  trabajaDe: Map<string, Record<string, Rol>>;
  pie: React.ReactNode;
}) {
  if (!total) {
    return (
      <Vacio
        titulo="Ningún ejercicio coincide"
        texto={conEquipo ? "Prueba con otro nombre, cambia el tipo o suma material." : "Prueba con otro nombre o cambia el tipo."}
      />
    );
  }
  return (
    <section aria-labelledby="titulo-listado">
      <Tarjeta className="overflow-hidden">
        <CabeceraTarjeta id="titulo-listado" titulo={titulo} accion={<span className="cifra text-xs text-tenue">{total}</span>} />
        <FilasEjercicios ejercicios={ejercicios} principales={principales} trabajaDe={trabajaDe} />
        {pie}
      </Tarjeta>
    </section>
  );
}

function FilasEjercicios({
  ejercicios,
  principales,
  trabajaDe,
}: {
  ejercicios: Ejercicio[];
  principales: Map<string, string[]>;
  trabajaDe: Map<string, Record<string, Rol>>;
}) {
  return (
    <Lista>
      {ejercicios.map((e) => (
        <li key={e.id} className="flex items-center gap-3 px-4 py-2.5">
          <MiniaturaMusculos resaltados={trabajaDe.get(e.id) ?? {}} className="h-11 w-10" />
          <span className="grid min-w-0 flex-1 gap-0.5 sm:grid-cols-[minmax(0,2fr)_minmax(0,2fr)_7.5rem] sm:items-center sm:gap-4">
            <span className="text-sm font-medium">{e.nombre}</span>
            <span className="truncate text-sm text-tenue">{(principales.get(e.id) ?? []).join(", ") || "—"}</span>
            <span className="mt-1 sm:mt-0 sm:justify-self-end">{e.dificultad && <NivelDificultad dificultad={e.dificultad} />}</span>
          </span>
        </li>
      ))}
    </Lista>
  );
}

function Vacio({ titulo, texto }: { titulo: string; texto: string }) {
  return <VacioBase icono={<Search aria-hidden className="size-5" />} titulo={titulo} texto={texto} />;
}
