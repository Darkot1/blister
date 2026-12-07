import { ChevronDown, MessageSquareQuote, ShieldAlert } from "lucide-react";
import { MapaCorporal, type CondicionesMapa } from "@/components/anatomia/mapa-corporal";
import { BotonAccion } from "@/components/ui/boton-accion";
import { CabeceraTarjeta, Tarjeta } from "@/components/ui/tarjeta";
import { hoyLocal } from "@/lib/calendario";
import {
  ETIQUETA_NIVEL,
  ETIQUETA_SEVERIDAD,
  etiquetaCondicion,
  masGrave,
  nivelDe,
  type NivelCondicion,
} from "@/lib/condiciones";
import { cargarZonas, zonaDe } from "@/lib/entrenamiento/condiciones";
import { fechaCorta } from "@/lib/formato";
import { obtenerContexto, type Contexto } from "@/lib/sesion";
import type { CondicionFila } from "@/lib/supabase/tipos-bd";
import { actualizarCondicion, borrarCondicion, cambiarEstadoCondicion, crearCondicion } from "../acciones";
import { EditarCondicion, NuevaCondicion, type ValoresCondicion } from "./condiciones-formulario";

const MARCA_NIVEL: Record<NivelCondicion, string> = { aviso: "bg-aviso", peligro: "bg-peligro" };
const TEXTO_NIVEL: Record<NivelCondicion, string> = { aviso: "text-aviso", peligro: "text-peligro" };

/**
 * Lesiones y condiciones del alumno: el mapa con las zonas afectadas, las activas con su severidad
 * y, plegadas, las ya resueltas. Lo que contó en su solicitud de la página se ofrece para registrarlo.
 */
export async function CondicionesAlumno({
  supabase,
  alumnoId,
  nombre,
}: {
  supabase: Contexto["supabase"];
  alumnoId: string;
  nombre: string;
}) {
  const { usuarioId, organizacionId } = await obtenerContexto();
  const [{ data: filas }, zonas, { data: musculos }, { data: solicitud }, { data: membresia }] = await Promise.all([
    supabase
      .from("condiciones_alumno")
      .select("*")
      .eq("alumno_id", alumnoId)
      .order("creado_en", { ascending: false })
      .limit(100),
    cargarZonas(supabase),
    supabase.from("musculos").select("slug, nombre").order("orden"),
    // Lo que escribió en «Lesiones o molestias» al pedir entrenar contigo (si llegó por la página).
    supabase
      .from("solicitudes")
      .select("lesiones, creado_en")
      .eq("alumno_id", alumnoId)
      .not("lesiones", "is", null)
      .order("creado_en", { ascending: false })
      .limit(1)
      .maybeSingle(),
    // Borrar el historial de salud es de propietario/admin (como las mediciones); el resto da de alta.
    supabase.from("miembros_organizacion").select("rol").eq("organizacion_id", organizacionId).eq("usuario_id", usuarioId).maybeSingle(),
  ]);
  const puedeBorrar = membresia?.rol === "propietario" || membresia?.rol === "admin";
  const hoy = hoyLocal();
  const condiciones = (filas ?? []).map((c) => ({ ...c, zona: zonaDe(c, zonas) }));
  const activas = condiciones.filter((c) => c.estado === "activo");
  const resueltas = condiciones.filter((c) => c.estado !== "activo");

  // Mapa: la región pinta sus músculos; la articulación, su punto.
  const mapa: CondicionesMapa = { musculos: {}, articulaciones: {} };
  for (const c of activas) {
    const nivel = nivelDe(c.severidad);
    if (c.zona?.tipo === "articulacion") {
      mapa.articulaciones[c.zona.slug] = { nivel: masGrave(mapa.articulaciones[c.zona.slug]?.nivel, nivel), nombre: c.zona.nombre };
    } else if (c.zona?.tipo === "region") {
      for (const m of c.zona.musculos) mapa.musculos[m] = masGrave(mapa.musculos[m], nivel);
    }
  }
  const conZona = activas.some((c) => c.zona);

  const opciones = {
    regiones: zonas.regiones.map(({ id, nombre }) => ({ id, nombre })),
    articulaciones: zonas.articulaciones.map(({ id, nombre }) => ({ id, nombre })),
  };
  const lesionesSolicitud = solicitud?.lesiones?.trim() || null;
  const yaRegistrada = lesionesSolicitud ? condiciones.some((c) => c.descripcion.trim() === lesionesSolicitud) : true;
  const crear = crearCondicion.bind(null, alumnoId);

  return (
    <Tarjeta className="mb-4 min-w-0 overflow-hidden">
      <section id="condiciones" aria-labelledby="titulo-condiciones" className="scroll-mt-20">
        <CabeceraTarjeta
          id="titulo-condiciones"
          titulo={`Lesiones y condiciones${activas.length ? ` · ${activas.length} ${activas.length === 1 ? "activa" : "activas"}` : ""}`}
          accion={<NuevaCondicion accion={crear} zonas={opciones} hoy={hoy} />}
        />

        {lesionesSolicitud && !yaRegistrada && (
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-linea border-l-[3px] border-l-aviso bg-aviso/[0.06] px-4 py-3">
            <div className="flex min-w-0 items-start gap-2.5">
              <MessageSquareQuote aria-hidden className="mt-0.5 size-4 shrink-0 text-aviso" />
              <div className="min-w-0">
                <p className="text-sm font-medium">Contó en su solicitud</p>
                <p className="text-sm whitespace-pre-line text-grafito">«{lesionesSolicitud}»</p>
              </div>
            </div>
            <NuevaCondicion
              accion={crear}
              zonas={opciones}
              hoy={hoy}
              texto="Convertir en condición"
              inicial={{
                tipo: "otro",
                descripcion: lesionesSolicitud.slice(0, 500),
                notas_entrenador: "Contado por el alumno en su solicitud.",
              }}
            />
          </div>
        )}

        {condiciones.length === 0 ? (
          <p className="flex items-start gap-2.5 px-4 py-5 text-sm text-tenue">
            <ShieldAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
            Sin lesiones ni condiciones registradas. Si {nombre} tiene alguna, anótala con su zona: el constructor te avisará de
            los ejercicios que la cargan.
          </p>
        ) : (
          <div className={conZona ? "grid md:grid-cols-[minmax(0,15rem)_minmax(0,1fr)]" : ""}>
            {conZona && (
              <div className="border-b border-linea px-4 py-4 md:border-r md:border-b-0">
                <MapaCorporal musculos={musculos ?? []} condiciones={mapa} mostrarProfundos={false} className="mx-auto max-w-56" />
              </div>
            )}
            <div className="min-w-0">
              {activas.length > 0 ? (
                <ul className="divide-y divide-linea">
                  {activas.map((c) => (
                    <FilaCondicion key={c.id} c={c} alumnoId={alumnoId} hoy={hoy} opciones={opciones} puedeBorrar={puedeBorrar} />
                  ))}
                </ul>
              ) : (
                <p className="px-4 py-5 text-sm text-tenue">Ninguna activa: todas están dadas de alta.</p>
              )}
              {resueltas.length > 0 && (
                <details className="plegable group border-t border-linea">
                  <summary className="etiqueta flex cursor-pointer list-none items-center justify-between px-4 py-2.5 transition-colors hover:text-tinta">
                    Resueltas · {resueltas.length}
                    <ChevronDown aria-hidden className="size-4 transition-transform duration-200 ease-salida group-open:rotate-180" />
                  </summary>
                  <ul className="divide-y divide-linea border-t border-linea">
                    {resueltas.map((c) => (
                      <FilaCondicion key={c.id} c={c} alumnoId={alumnoId} hoy={hoy} opciones={opciones} puedeBorrar={puedeBorrar} />
                    ))}
                  </ul>
                </details>
              )}
            </div>
          </div>
        )}
      </section>
    </Tarjeta>
  );
}

function FilaCondicion({
  c,
  alumnoId,
  hoy,
  opciones,
  puedeBorrar,
}: {
  c: CondicionFila & { zona: ReturnType<typeof zonaDe> };
  alumnoId: string;
  hoy: string;
  opciones: React.ComponentProps<typeof NuevaCondicion>["zonas"];
  puedeBorrar: boolean;
}) {
  const activa = c.estado === "activo";
  const nivel = nivelDe(c.severidad);
  const etiqueta = etiquetaCondicion(c.tipo, c.zona?.nombre ?? null);
  // Llegó de la solicitud (o se registró a la carrera): sin zona ni severidad, el aviso no puede ayudar aún.
  const porValorar = activa && !c.zona && !c.severidad;
  const inicial: ValoresCondicion = {
    tipo: c.tipo,
    zona: c.articulacion_id ? `a:${c.articulacion_id}` : c.region_corporal_id ? `r:${c.region_corporal_id}` : "",
    severidad: c.severidad ?? "",
    descripcion: c.descripcion,
    fecha_inicio: c.fecha_inicio ?? "",
    notas_entrenador: c.notas_entrenador ?? "",
  };

  return (
    <li className={`flex flex-wrap items-start gap-x-3 gap-y-2 px-4 py-3 ${activa ? "" : "text-grafito"}`}>
      <span
        aria-hidden
        className={`mt-1.5 size-2 shrink-0 rounded-[1px] ${activa ? MARCA_NIVEL[nivel] : "border border-linea-fuerte"}`}
      />
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="text-sm font-semibold">{etiqueta}</span>
          {c.severidad && (
            <span className={`rounded-[var(--radius-chip)] bg-hueso px-1.5 py-0.5 text-xs font-medium ${activa ? TEXTO_NIVEL[nivel] : "text-tenue"}`}>
              {ETIQUETA_SEVERIDAD[c.severidad]}
              {activa && <span className="sr-only"> · {ETIQUETA_NIVEL[nivel]}</span>}
            </span>
          )}
          {porValorar && (
            <span className="rounded-[var(--radius-chip)] border border-dashed border-aviso/60 px-1.5 py-0.5 text-xs font-medium text-aviso">
              Por valorar
            </span>
          )}
        </p>
        <p className="mt-0.5 text-sm whitespace-pre-line">{c.descripcion}</p>
        {c.notas_entrenador && <p className="mt-1 text-xs whitespace-pre-line text-tenue">{c.notas_entrenador}</p>}
        <p className="cifra mt-1 text-xs text-tenue">
          {c.fecha_inicio ? `Desde ${fechaCorta(c.fecha_inicio)}` : `Registrada el ${fechaCorta(c.creado_en)}`}
          {!activa && c.fecha_resolucion ? ` · De alta el ${fechaCorta(c.fecha_resolucion)}` : ""}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        <EditarCondicion
          accion={actualizarCondicion.bind(null, alumnoId, c.id)}
          borrar={puedeBorrar ? borrarCondicion.bind(null, alumnoId, c.id) : undefined}
          zonas={opciones}
          hoy={hoy}
          inicial={inicial}
          nombre={etiqueta}
        />
        {activa ? (
          <BotonAccion accion={cambiarEstadoCondicion.bind(null, alumnoId, c.id, "resuelto")} className="h-8 px-3">
            Dar de alta
          </BotonAccion>
        ) : (
          <BotonAccion accion={cambiarEstadoCondicion.bind(null, alumnoId, c.id, "activo")} className="h-8 px-3">
            Reabrir
          </BotonAccion>
        )}
      </div>
    </li>
  );
}
