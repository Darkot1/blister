import Form from "next/form";
import Link from "next/link";
import { Search } from "lucide-react";
import { claseControl } from "@/components/ui/campo";
import { Paginacion, conParametros, leerPagina } from "@/components/ui/paginacion";
import { obtenerContexto } from "@/lib/sesion";
import { rankearEjercicios, type Rol } from "@/lib/ejercicios/ranking";
import { ETIQUETA_TIPO } from "@/lib/ejercicios/etiquetas";
import { ExploradorEjercicios } from "./selector-musculos";
import { todasLasFilas } from "@/lib/supabase/paginar";
import { agruparEquipo } from "@/lib/entrenamiento/cargar";
import { ATAJOS_EQUIPO, atajoActivo, contarPorEquipo, leerEquipo, sePuedeHacer, slugsDeAtajo } from "@/lib/ejercicios/equipamiento";
import { Listado, POR_PAGINA, Resumen, Sugeridos } from "./listas";
import { FiltroEquipo } from "./filtro-equipo";

type Busqueda = PageProps<"/ejercicios">["searchParams"];

/** Minúsculas y sin tildes: "Bíceps" coincide con "biceps". */
const normalizar = (texto: string) => texto.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

export async function Biblioteca({ searchParams }: { searchParams: Busqueda }) {
  const parametros = await searchParams;
  const q = typeof parametros.q === "string" ? parametros.q.trim() : "";
  const tipo = typeof parametros.tipo === "string" && parametros.tipo in ETIQUETA_TIPO ? parametros.tipo : "";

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
  const tiposPresentes = Object.keys(ETIQUETA_TIPO).filter((t) => cuentaTipo.has(t));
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
          {[["", "Todos", alAlcance.length] as const, ...tiposPresentes.map((t) => [t, ETIQUETA_TIPO[t], cuentaTipo.get(t) ?? 0] as const)].map(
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
            titulo={`${tipo ? ETIQUETA_TIPO[tipo] : "Resultados"}${q ? ` · “${q}”` : ""}`}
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
