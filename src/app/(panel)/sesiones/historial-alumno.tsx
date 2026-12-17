import Link from "next/link";
import { Encabezado } from "@/components/comunes/encabezado";
import { Avatar } from "@/components/ui/avatar";
import { EnlaceBoton } from "@/components/ui/boton";
import { POR_PAGINA, Paginacion, conParametros, consultarPagina, leerPagina, paginaPedida } from "@/components/ui/paginacion";
import { CabeceraTarjeta, Tarjeta, claseSegmentado, claseSegmento } from "@/components/ui/tarjeta";
import type { PlanActivo } from "@/lib/entrenamiento/planes";
import {
  contarSesionesAlumno, paginaSesionesAlumno, type FilaSesion
} from "@/lib/entrenamiento/sesiones";
import { etiquetaDiaLarga, partesLocales } from "@/lib/calendario";
import { obtenerContexto } from "@/lib/sesion";
import { normalizar } from "@/lib/texto";
import { type Alumno, FILTROS, TOPE_BUSQUEDA } from "./parametros";
import { Buscador } from "./buscador";
import { Rutina } from "./lista-empezar";
import { ListaSesiones } from "./lista-sesiones";

/** Todas las sesiones de un alumno, filtrables por estado, con su rutina arriba. Paginadas en la base. */
export async function HistorialAlumno({
  alumno,
  plan,
  estado,
  pagina: paginaParametro,
  q,
}: {
  alumno: Alumno;
  plan: PlanActivo | null;
  estado: string | string[] | undefined;
  pagina: string | string[] | undefined;
  /** Busca por el día de la rutina o la fecha ("pierna", "15 de octubre"). */
  q: string;
}) {
  const { supabase } = await obtenerContexto();
  const elegido = FILTROS.find((f) => f.valor === estado) ?? FILTROS[0];
  const url = (cambios: { estado?: string; pagina?: number }) =>
    conParametros("/sesiones", { alumno: alumno.id, q, estado: cambios.estado ?? elegido.valor, pagina: cambios.pagina ?? 1 });

  let sesiones: FilaSesion[];
  let total: number;
  let pagina: number;
  let cuentas: number[];
  if (q) {
    // La búsqueda compara con la fecha escrita ("15 de octubre"), que la base no conoce:
    // se filtra en el servidor sobre las más recientes, con tope.
    const cumple = (f: (typeof FILTROS)[number], e: string) => !f.estados || (f.estados as readonly string[]).includes(e);
    const coincide = (s: FilaSesion) =>
      normalizar(`${s.dia ?? "Sesión libre"} ${s.fecha ? etiquetaDiaLarga(partesLocales(s.fecha).fecha) : ""}`).includes(normalizar(q));
    const { data } = await paginaSesionesAlumno(supabase, alumno.id, null, 0, TOPE_BUSQUEDA - 1);
    const encontradas = data.filter(coincide);
    const filtradas = encontradas.filter((s) => cumple(elegido, s.estado));
    total = filtradas.length;
    pagina = leerPagina(paginaParametro, total, POR_PAGINA);
    sesiones = filtradas.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA);
    cuentas = FILTROS.map((f) => encontradas.filter((s) => cumple(f, s.estado)).length);
  } else {
    const [resultado, conteos] = await Promise.all([
      consultarPagina(
        (desde, hasta) => paginaSesionesAlumno(supabase, alumno.id, elegido.estados, desde, hasta),
        paginaPedida(paginaParametro),
      ),
      contarSesionesAlumno(supabase, alumno.id, FILTROS.map((f) => f.estados)),
    ]);
    ({ filas: sesiones, total, pagina } = resultado);
    cuentas = conteos;
  }

  return (
    <div className="mx-auto max-w-3xl">
      <Encabezado
        volver={{ href: "/sesiones", texto: "Sesiones" }}
        titulo={`${alumno.nombres} ${alumno.apellidos}`}
        figura={<Avatar id={alumno.id} nombres={alumno.nombres} apellidos={alumno.apellidos} tamano="xl" />}
        descripcion={plan ? `Rutina activa: ${plan.nombre}` : "Sin rutina activa"}
        acciones={
          <>
            <Buscador q={q} ocultos={{ alumno: alumno.id, estado: elegido.valor || undefined }} marcador="Buscar por día o fecha" />
            <EnlaceBoton href={`/progreso?alumno=${alumno.id}`} variante="secundario">
              Ver progreso
            </EnlaceBoton>
          </>
        }
      />
      <Tarjeta className="mb-6 overflow-hidden">
        <Rutina alumnoId={alumno.id} plan={plan} />
      </Tarjeta>

      <nav aria-label="Filtrar por estado" className={`${claseSegmentado} mb-4 max-w-full overflow-x-auto`}>
        {FILTROS.map((f) => (
          <Link
            key={f.valor}
            href={url({ estado: f.valor })}
            scroll={false}
            aria-current={f === elegido ? "true" : undefined}
            className={`${claseSegmento(f === elegido)} inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap`}
          >
            {f.texto}
            <span className="cifra text-xs opacity-70">{cuentas[FILTROS.indexOf(f)]}</span>
          </Link>
        ))}
      </nav>

      <Tarjeta className="overflow-hidden">
        <CabeceraTarjeta titulo="Sesiones" accion={<span className="cifra text-xs text-tenue">{total}</span>} />
        <ListaSesiones sesiones={sesiones} vacio={q ? `Ninguna sesión coincide con «${q}».` : "Sin sesiones en este estado."} />
        <Paginacion pagina={pagina} total={total} porPagina={POR_PAGINA} href={(n) => url({ pagina: n })} />
      </Tarjeta>
    </div>
  );
}
