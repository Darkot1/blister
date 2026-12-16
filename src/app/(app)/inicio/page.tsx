import type { Metadata } from "next";
import { Suspense } from "react";
import { Esqueleto } from "@/components/ui/esqueleto";
import { obtenerContexto, obtenerPerfil } from "@/lib/sesion";
import { diasDeSesiones, planesActivos } from "@/lib/entrenamiento/planes";
import {
  aInstante,
  diasDeSemana,
  etiquetaDia,
  hoyLocal,
  inicioSemana,
  partesLocales,
  sumarDias,
} from "@/lib/calendario";
import { VistaPanel } from "./vista";
import { PorCobrar, type CuotaPorCobrar } from "./por-cobrar";

export const metadata: Metadata = { title: "Panel" };

export default function PaginaInicio() {
  return (
    <Suspense fallback={<Cargando />}>
      <Panel />
    </Suspense>
  );
}

function Cargando() {
  return (
    <div role="status" aria-label="Cargando">
      <Esqueleto className="mb-6 h-14 w-64" />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Esqueleto className="col-span-2 h-[22rem] lg:row-span-2" />
        <Esqueleto className="h-40" />
        <Esqueleto className="h-40" />
        <Esqueleto className="col-span-2 h-44" />
      </div>
    </div>
  );
}

function saludo(minutos: number) {
  if (minutos < 12 * 60) return "Buenos días";
  if (minutos < 19 * 60) return "Buenas tardes";
  return "Buenas noches";
}

const PENDIENTES = ["programada", "confirmada"];

type Supabase = Awaited<ReturnType<typeof obtenerContexto>>["supabase"];

/**
 * Cuotas sin pagar que vencen hasta `hasta`, de las que vencen primero, solo de alumnos no
 * archivados (esas no se cobran desde el panel). Lee por tandas para que las de archivados no
 * ocupen el cupo.
 */
async function cuotasSinPagar(supabase: Supabase, hasta: string, cupo: number) {
  const TANDA = 50;
  const lista: CuotaPorCobrar[] = [];
  for (let desde = 0; lista.length < cupo && desde < TANDA * 10; desde += TANDA) {
    const { data } = await supabase
      .from("cuotas")
      .select("id, alumno_id, concepto, monto, moneda, vence_el")
      .is("pagada_en", null)
      .lte("vence_el", hasta)
      .order("vence_el")
      .order("id")
      .range(desde, desde + TANDA - 1);
    if (!data?.length) break;
    const { data: alumnos } = await supabase
      .from("alumnos")
      .select("id, nombres, apellidos")
      .in("id", [...new Set(data.map((c) => c.alumno_id))])
      .neq("estado", "archivado");
    const activo = new Map((alumnos ?? []).map((a) => [a.id, a]));
    for (const c of data) {
      const alumno = activo.get(c.alumno_id);
      if (alumno) lista.push({ ...c, alumno });
    }
    if (data.length < TANDA) break;
  }
  return lista.slice(0, cupo);
}

async function Panel() {
  const { supabase, organizacionId } = await obtenerContexto();
  // La hora actual se lee después de un acceso dinámico (Cache Components).
  const ahora = partesLocales(new Date().toISOString());
  const hoy = hoyLocal();
  const lunes = inicioSemana(hoy);
  const fin = sumarDias(hoy, 8);

  const [
    perfil,
    { count: activos },
    { count: inactivos },
    { count: porAtender },
    { data: recientes },
    { data: citas },
    { data: solicitudes, count: solicitudesNuevas },
    { data: espacio },
    cuotasPorCobrar,
  ] = await Promise.all([
      obtenerPerfil(),
      supabase.from("alumnos").select("id", { count: "exact", head: true }).eq("estado", "activo"),
      supabase.from("alumnos").select("id", { count: "exact", head: true }).eq("estado", "inactivo"),
      // Conteo aparte: la lista de citas de abajo está limitada y no sirve para contar.
      supabase
        .from("citas")
        .select("id", { count: "exact", head: true })
        .gte("inicia_en", aInstante(hoy, "00:00"))
        .lt("inicia_en", aInstante(fin, "00:00"))
        .in("estado", PENDIENTES),
      supabase.from("alumnos").select("id, nombres, apellidos, creado_en").neq("estado", "archivado")
        .order("creado_en", { ascending: false }).limit(5),
      // Desde el lunes (para la gráfica de la semana) hasta dentro de 8 días (próximas citas).
      supabase
        .from("citas")
        .select("id, alumno_id, sesion_id, tipo, estado, inicia_en, termina_en")
        .gte("inicia_en", aInstante(lunes, "00:00"))
        .lt("inicia_en", aInstante(fin, "00:00"))
        .not("estado", "in", "(cancelada,reprogramada)")
        .order("inicia_en")
        .limit(300),
      // Lo que llegó desde la página pública y espera respuesta.
      supabase
        .from("solicitudes")
        .select("id, tipo, nombres, apellidos, objetivo, creado_en", { count: "exact" })
        .eq("estado", "nueva")
        .order("creado_en", { ascending: false })
        .limit(4),
      supabase.from("organizaciones").select("pagina_publica").eq("id", organizacionId).maybeSingle(),
      // Cuotas sin pagar, vencidas o que vencen en la próxima semana.
      cuotasSinPagar(supabase, sumarDias(hoy, 7), 8),
    ]);

  const conFecha = (citas ?? []).map((c) => ({ ...c, ...partesLocales(c.inicia_en) }));
  const deHoyBase = conFecha.filter((c) => c.fecha === hoy);
  // Solo los nombres de quienes tienen citas en pantalla: la tabla completa se cortaría a las 1.000 filas.
  const idsConCita = [...new Set(conFecha.map((c) => c.alumno_id))];
  const [{ data: alumnos }, rutinaDe, planes] = await Promise.all([
    idsConCita.length
      ? supabase.from("alumnos").select("id, nombres, apellidos").in("id", idsConCita)
      : Promise.resolve({ data: [] as { id: string; nombres: string; apellidos: string }[] }),
    diasDeSesiones(supabase, deHoyBase.flatMap((c) => (c.sesion_id ? [c.sesion_id] : []))),
    planesActivos(supabase, [...new Set(deHoyBase.map((c) => c.alumno_id))]),
  ]);
  const nombre = new Map((alumnos ?? []).map((a) => [a.id, `${a.nombres} ${a.apellidos}`]));
  const deHoy = deHoyBase.map((c) => ({
    ...c,
    fin: partesLocales(c.termina_en).minutos,
    rutina: c.sesion_id ? (rutinaDe.get(c.sesion_id) ?? null) : null,
    plan: planes.get(c.alumno_id)?.nombre ?? null,
  }));
  const proximas = conFecha.filter((c) => c.fecha > hoy);
  const siguiente = deHoy.find((c) => c.minutos >= ahora.minutos && PENDIENTES.includes(c.estado));
  const semana = diasDeSemana(lunes).map((fecha) => ({
    fecha,
    etiqueta: etiquetaDia(fecha),
    valor: conFecha.filter((c) => c.fecha === fecha).length,
  }));

  return (
    <>
      <VistaPanel
        hoy={hoy}
        titulo={`${saludo(ahora.minutos)}${perfil?.nombres ? `, ${perfil.nombres.split(" ")[0]}` : ""}`}
        deHoy={deHoy}
        ahora={ahora.minutos}
        siguienteId={siguiente?.id}
        nombre={nombre}
        semana={semana}
        proximas={proximas}
        recientes={recientes ?? []}
        activos={activos ?? 0}
        inactivos={inactivos ?? 0}
        solicitudes={solicitudes ?? []}
        solicitudesNuevas={solicitudesNuevas ?? 0}
        paginaActiva={espacio?.pagina_publica ?? false}
        porAtender={porAtender ?? 0}
      />
      <PorCobrar cuotas={cuotasPorCobrar} hoy={hoy} />
    </>
  );
}
