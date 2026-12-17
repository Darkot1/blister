import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowRight, Check, Plus, Search } from "lucide-react";
import { EnlaceBoton } from "@/components/ui/boton";
import { Encabezado } from "@/components/comunes/encabezado";
import { claseControl } from "@/components/ui/campo";
import { Esqueleto, EsqueletoLista } from "@/components/ui/esqueleto";
import { Paginacion, conParametros, leerPagina } from "@/components/ui/paginacion";
import { CabeceraTarjeta, Lista, Tarjeta, Vacio as VacioBase } from "@/components/ui/tarjeta";
import { obtenerContexto } from "@/lib/sesion";
import { rankearEjercicios, type Rol } from "@/lib/ejercicios/ranking";
import { ETIQUETA_DIFICULTAD, ETIQUETA_TIPO } from "@/lib/ejercicios/etiquetas";
import { NivelDificultad } from "@/components/ui/nivel-dificultad";
import { MiniaturaMusculos } from "@/components/anatomia/miniatura-musculos";
import { ExploradorEjercicios } from "./selector-musculos";
import { todasLasFilas } from "@/lib/supabase/paginar";
import { agruparEquipo } from "@/lib/entrenamiento/cargar";
import { ATAJOS_EQUIPO, atajoActivo, contarPorEquipo, leerEquipo, sePuedeHacer, slugsDeAtajo } from "@/lib/ejercicios/equipamiento";

export const metadata: Metadata = { title: "Ejercicios" };

const TIPOS = ETIQUETA_TIPO;
const DIFICULTAD = ETIQUETA_DIFICULTAD;

const ROL: Record<Rol, string> = { principal: "principal", secundario: "secundario", estabilizador: "estabilizador" };

type Busqueda = PageProps<"/ejercicios">["searchParams"];

export default function PaginaEjercicios({ searchParams }: PageProps<"/ejercicios">) {
  return (
    <>
      <Encabezado
        titulo="Ejercicios"
        miga="Entrenamiento"
        descripcion="Elige músculos en el mapa y te sugerimos ejercicios ordenados por relevancia."
        acciones={
          <EnlaceBoton href="/maestros/ejercicios/nuevo" variante="secundario">
            <Plus aria-hidden className="size-4" /> Crear ejercicio
          </EnlaceBoton>
        }
      />
      <Suspense fallback={<Cargando />}>
        <Biblioteca searchParams={searchParams} />
      </Suspense>
    </>
  );
}

function Cargando() {
  return (
    <div className="grid gap-6 lg:grid-cols-[20rem_minmax(0,1fr)]">
      <Esqueleto className="h-[30rem] w-full" />
      <EsqueletoLista filas={8} />
    </div>
  );
}

/** Minúsculas y sin tildes: "Bíceps" coincide con "biceps". */
const normalizar = (texto: string) => texto.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

async function Biblioteca({ searchParams }: { searchParams: Busqueda }) {
  const parametros = await searchParams;
  const q = typeof parametros.q === "string" ? parametros.q.trim() : "";
  const tipo = typeof parametros.tipo === "string" && parametros.tipo in TIPOS ? parametros.tipo : "";

  const { supabase } = await obtenerContexto();
  // `todasLasFilas` corta en el primer error sin propagarlo: se anota aquí para avisar.
  const errores: unknown[] = [];
  const [{ data: ejercicios }, { data: relaciones }, { data: musculos }, { data: equipos }, { data: equipamiento }] = await Promise.all([
    todasLasFilas(async (desde, hasta) => {
      const r = await supabase
        .from("ejercicios")
        .select("id, nombre, tipo, dificultad, es_global")
        .eq("estado", "activo")
        .order("nombre")
        .order("id")
        .range(desde, hasta);
      if (r.error) errores.push(r.error);
      return r;
    }),
    todasLasFilas((desde, hasta) =>
      supabase.from("ejercicios_musculos").select("ejercicio_id, musculo_id, rol").order("ejercicio_id").order("musculo_id").range(desde, hasta),
    ),
    supabase.from("musculos").select("id, slug, nombre").order("orden"),
    todasLasFilas((desde, hasta) =>
      supabase
        .from("ejercicios_equipamiento")
        .select("ejercicio_id, equipamiento_id")
        .order("ejercicio_id")
        .order("equipamiento_id")
        .range(desde, hasta),
    ),
    supabase.from("equipamiento").select("id, slug, nombre").order("nombre"),
  ]);
  const error = errores.length > 0;

  const listaMusculos = musculos ?? [];
  const slugValido = new Set(listaMusculos.map((m) => m.slug));
  const seleccionados =
    typeof parametros.m === "string" ? [...new Set(parametros.m.split(",").filter((s) => slugValido.has(s)))] : [];

  const slugDe = new Map(listaMusculos.map((m) => [m.id, m.slug]));
  const nombreDe = new Map(listaMusculos.map((m) => [m.slug, m.nombre]));
  const enlaces = (relaciones ?? []).map((r) => ({
    ejercicioId: r.ejercicio_id,
    slug: slugDe.get(r.musculo_id) ?? "",
    rol: r.rol as Rol,
  }));
  const principales = new Map<string, string[]>();
  const trabajaDe = new Map<string, Record<string, Rol>>();
  for (const e of enlaces) {
    if (e.slug) trabajaDe.set(e.ejercicioId, { ...trabajaDe.get(e.ejercicioId), [e.slug]: e.rol });
  }
  for (const e of enlaces) {
    if (e.rol !== "principal") continue;
    principales.set(e.ejercicioId, [...(principales.get(e.ejercicioId) ?? []), nombreDe.get(e.slug) ?? ""]);
  }

  const { equipoDe, materiales } = agruparEquipo(equipos, equipamiento ?? []);
  const slugsEquipo = new Set(materiales.map((e) => e.slug));
  const conEquipo = leerEquipo(parametros.equipo, slugsEquipo);
  const disponibles = new Set(conEquipo);
  const alAlcance = (ejercicios ?? []).filter((e) => sePuedeHacer(equipoDe.get(e.id), disponibles));

  const filtrados = alAlcance.filter(
    (e) => (!tipo || e.tipo === tipo) && (!q || normalizar(e.nombre).includes(normalizar(q))),
  );
  // Los conteos de tipo respetan el material; los de material, el tipo.
  const cuentaTipo = new Map<string, number>();
  for (const e of ejercicios ?? []) cuentaTipo.set(e.tipo, 0);
  for (const e of alAlcance) cuentaTipo.set(e.tipo, (cuentaTipo.get(e.tipo) ?? 0) + 1);
  const tiposPresentes = Object.keys(TIPOS).filter((t) => cuentaTipo.has(t));
  const cuentaEquipo = contarPorEquipo(
    (ejercicios ?? []).filter((e) => !tipo || e.tipo === tipo),
    equipoDe,
    conEquipo,
    materiales.map((e) => e.slug),
  );

  // Cada filtro conserva la búsqueda, los músculos elegidos y el material.
  const m = seleccionados.join(",");
  const equipo = conEquipo.join(",");
  const url = (cambios: { tipo?: string; equipo?: string; pagina?: number }) =>
    conParametros("/ejercicios", { m, q, tipo, equipo, ...cambios, pagina: cambios.pagina ?? 1 });
  const alternarEquipo = (slug: string) =>
    (disponibles.has(slug) ? conEquipo.filter((s) => s !== slug) : [...conEquipo, slug]).join(",");
  const atajo = atajoActivo(conEquipo, slugsEquipo);

  const sugerencias = seleccionados.length ? rankearEjercicios(filtrados, enlaces, seleccionados) : [];
  const lista = seleccionados.length ? sugerencias : filtrados;
  const pagina = leerPagina(parametros.pagina, lista.length, POR_PAGINA);
  const desde = (pagina - 1) * POR_PAGINA;
  const paginacion = (
    <Paginacion pagina={pagina} total={lista.length} porPagina={POR_PAGINA} href={(n) => url({ pagina: n })} />
  );

  return (
    <ExploradorEjercicios
      musculos={listaMusculos.map(({ slug, nombre }) => ({ slug, nombre }))}
      seleccionados={seleccionados}
      busqueda={
        <Form action="/ejercicios" className="mb-3">
          {m && <input type="hidden" name="m" value={m} />}
          {tipo && <input type="hidden" name="tipo" value={tipo} />}
          {equipo && <input type="hidden" name="equipo" value={equipo} />}
          <label className="relative block sm:max-w-sm">
            <span className="sr-only">Buscar ejercicio</span>
            <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-tenue" />
            <input name="q" type="search" defaultValue={q} placeholder="Buscar por nombre" className={`${claseControl} pl-9`} />
          </label>
        </Form>
      }
      tipos={
        /* Enlaces y no botones de envío: next/form no incluye el botón pulsado en la URL. */
        // `contents`: los tipos siguen en la misma línea que los músculos, a su derecha.
        <nav aria-label="Filtrar por tipo" className="contents">
          {[["", "Todos", alAlcance.length] as const, ...tiposPresentes.map((t) => [t, TIPOS[t], cuentaTipo.get(t) ?? 0] as const)].map(
            ([valor, texto, n]) => (
              <Link
                key={valor || "todos"}
                href={url({ tipo: valor })}
                scroll={false}
                aria-current={tipo === valor ? "true" : undefined}
                className={`tactil inline-flex h-8 items-center gap-1.5 rounded-[var(--radius-chip)] border px-2.5 text-sm transition-[color,background-color,border-color,transform] duration-150 ease-salida active:scale-[0.97] ${
                  tipo === valor
                    ? "border-tinta bg-tinta font-semibold text-sobre-tinta"
                    : "border-linea bg-superficie text-grafito hover:border-linea-fuerte hover:text-tinta"
                }`}
              >
                {texto}
                <span className={`cifra text-[0.6875rem] ${tipo === valor ? "opacity-60" : "text-tenue"}`}>{n}</span>
              </Link>
            ),
          )}
        </nav>
      }
      equipo={
        materiales.length > 0 && (
          <FiltroEquipo
            materiales={materiales}
            seleccion={conEquipo}
            cuenta={cuentaEquipo}
            atajos={ATAJOS_EQUIPO.flatMap((a) => {
              const slugs = slugsDeAtajo(a, slugsEquipo);
              return slugs.length
                ? [{ clave: a.clave, etiqueta: a.etiqueta, href: url({ equipo: slugs.join(",") }), activo: atajo?.clave === a.clave }]
                : [];
            })}
            hrefTodo={url({ equipo: "" })}
            href={(slug) => url({ equipo: alternarEquipo(slug) })}
          />
        )
      }
    >
      {error ? (
          <p className="text-peligro">No se pudieron cargar los ejercicios. Recarga la página.</p>
        ) : seleccionados.length ? (
          <Sugeridos
            sugerencias={sugerencias.slice(desde, desde + POR_PAGINA)}
            inicio={desde}
            total={sugerencias.length}
            nombreDe={nombreDe}
            trabajaDe={trabajaDe}
            pie={paginacion}
          />
        ) : !tipo && !q && !(conEquipo.length && !filtrados.length) ? (
          <Resumen ejercicios={filtrados} principales={principales} trabajaDe={trabajaDe} url={url} />
        ) : (
          <Listado
            titulo={`${tipo ? TIPOS[tipo] : "Resultados"}${q ? ` · “${q}”` : ""}`}
            conEquipo={conEquipo.length > 0}
            ejercicios={filtrados.slice(desde, desde + POR_PAGINA)}
            total={filtrados.length}
            principales={principales}
            trabajaDe={trabajaDe}
            pie={paginacion}
          />
        )}
    </ExploradorEjercicios>
  );
}

const POR_PAGINA = 20;
const POR_TIPO_EN_RESUMEN = 5;

type Ejercicio = { id: string; nombre: string; tipo: string; dificultad: string | null };

function Sugeridos({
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
                      ({ROL[c.rol]})
                    </span>
                  ))}
                </p>
              </div>
              <div className="col-start-3 flex items-center gap-4 text-sm text-tenue sm:col-start-auto">
                <span>{TIPOS[e.tipo]}{e.dificultad ? `, ${DIFICULTAD[e.dificultad].toLowerCase()}` : ""}</span>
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
function Resumen({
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
  const porTipo = Object.keys(TIPOS)
    .map((tipo) => ({ tipo, lista: ejercicios.filter((e) => e.tipo === tipo) }))
    .filter((g) => g.lista.length);

  if (!porTipo.length) return <Vacio titulo="Aún no hay ejercicios" texto="La biblioteca está vacía." />;

  return (
    <div className="space-y-4">
      {porTipo.map(({ tipo, lista }) => (
        <section key={tipo} aria-labelledby={`tipo-${tipo}`}>
          <Tarjeta className="overflow-hidden">
            <CabeceraTarjeta id={`tipo-${tipo}`} titulo={TIPOS[tipo]} accion={<span className="cifra text-xs text-tenue">{lista.length}</span>} />
            <FilasEjercicios ejercicios={lista.slice(0, POR_TIPO_EN_RESUMEN)} principales={principales} trabajaDe={trabajaDe} />
            {lista.length > POR_TIPO_EN_RESUMEN && (
              <Link
                href={url({ tipo })}
                scroll={false}
                className="group flex min-h-11 items-center justify-between border-t border-linea bg-hueso/40 px-4 py-2.5 text-sm font-medium text-grafito transition-colors duration-150 hover:bg-hueso/70 hover:text-tinta"
              >
                <span>
                  Ver los <span className="cifra">{lista.length}</span> ejercicios de {TIPOS[tipo].toLowerCase()}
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
function Listado({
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

const claseChip = (activo: boolean) =>
  `tactil inline-flex h-8 items-center gap-1.5 rounded-[var(--radius-chip)] border px-2.5 text-sm transition-[color,background-color,border-color,transform] duration-150 ease-salida active:scale-[0.97] ${
    activo
      ? "border-tinta bg-tinta font-semibold text-sobre-tinta"
      : "border-linea bg-superficie text-grafito hover:border-linea-fuerte hover:text-tinta"
  }`;

/**
 * "Tengo: mancuernas, banda…": chips-enlace de selección múltiple más atajos. Cada número es
 * cuántos ejercicios con ese material se pueden hacer si se suma a lo elegido.
 */
function FiltroEquipo({
  materiales,
  seleccion,
  cuenta,
  atajos,
  hrefTodo,
  href,
}: {
  materiales: { slug: string; nombre: string }[];
  seleccion: string[];
  cuenta: Map<string, number>;
  atajos: { clave: string; etiqueta: string; href: string; activo: boolean }[];
  hrefTodo: string;
  href: (slug: string) => string;
}) {
  const elegidos = new Set(seleccion);
  return (
    <nav aria-label="Filtrar por material disponible" className="mb-5 flex flex-wrap items-center gap-1.5">
      <span className="etiqueta mr-1">Material</span>
      <Link href={hrefTodo} scroll={false} aria-current={!seleccion.length ? "true" : undefined} className={claseChip(!seleccion.length)}>
        Cualquiera
      </Link>
      {atajos.map((a) => (
        <Link key={a.clave} href={a.href} scroll={false} aria-current={a.activo ? "true" : undefined} className={claseChip(a.activo)}>
          {a.etiqueta}
        </Link>
      ))}
      <span aria-hidden className="mx-1.5 hidden h-6 w-px bg-linea sm:block" />
      {materiales.map(({ slug, nombre }) => {
        const activo = elegidos.has(slug);
        return (
          <Link
            key={slug}
            href={href(slug)}
            scroll={false}
            aria-current={activo ? "true" : undefined}
            className={claseChip(activo)}
          >
            {activo && <Check aria-hidden className="size-3.5" />}
            {nombre}
            <span className={`cifra text-[0.6875rem] ${activo ? "opacity-60" : "text-tenue"}`}>{cuenta.get(slug) ?? 0}</span>
          </Link>
        );
      })}
      {seleccion.length > 0 && (
        <p className="basis-full pt-0.5 text-xs text-tenue">El peso corporal siempre cuenta: solo se muestran ejercicios que puedes hacer con lo elegido.</p>
      )}
    </nav>
  );
}
