import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Inbox, Mail, MessageCircle, Phone, Settings } from "lucide-react";
import { Encabezado } from "@/components/comunes/encabezado";
import { Avatar } from "@/components/ui/avatar";
import { EnlaceBoton } from "@/components/ui/boton";
import { EsqueletoLista } from "@/components/ui/esqueleto";
import { Aviso } from "@/components/ui/aviso";
import { POR_PAGINA, Paginacion, conParametros, consultarPagina, paginaPedida } from "@/components/ui/paginacion";
import { Tarjeta, Vacio, claseSegmentado, claseSegmento } from "@/components/ui/tarjeta";
import { ETIQUETA_TIPO_OBJETIVO, edad, fechaCorta, fechaHora } from "@/lib/formato";
import { enlaceWhatsapp } from "@/lib/pagina-publica/contenido";
import { obtenerContexto } from "@/lib/sesion";
import { aceptarSolicitud, cambiarEstadoSolicitud } from "./acciones";
import { AccionesSolicitud } from "./acciones-solicitud";

export const metadata: Metadata = { title: "Solicitudes" };

const FILTROS = [
  { valor: "nueva", texto: "Nuevas" },
  { valor: "aceptada", texto: "Aceptadas" },
  { valor: "descartada", texto: "Descartadas" },
] as const;

export default function PaginaSolicitudes({ searchParams }: PageProps<"/alumnos/solicitudes">) {
  return (
    <>
      <Encabezado
        titulo="Solicitudes"
        volver={{ href: "/alumnos", texto: "Alumnos" }}
        descripcion="Lo que llega desde tu página pública. Agrega como alumno a quien quieras entrenar; nadie entra sin que lo decidas."
        acciones={
          <EnlaceBoton href="/configuracion?seccion=espacio" variante="secundario">
            <Settings aria-hidden className="size-4" /> Mi página pública
          </EnlaceBoton>
        }
      />
      <Suspense fallback={<EsqueletoLista filas={4} />}>
        <Lista searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Lista({ searchParams }: { searchParams: PageProps<"/alumnos/solicitudes">["searchParams"] }) {
  const { estado: parametro, pagina: paginaParametro } = await searchParams;
  const elegido = FILTROS.find((f) => f.valor === parametro) ?? FILTROS[0];
  const { supabase } = await obtenerContexto();
  const [{ filas: solicitudes, error, total, pagina }, cuentas] = await Promise.all([
    consultarPagina(
      (desde, hasta) =>
        supabase
          .from("solicitudes")
          .select("id, tipo, nombres, apellidos, correo, telefono, objetivo, mensaje, fecha_nacimiento, lesiones, estado, alumno_id, creado_en", { count: "exact" })
          .eq("estado", elegido.valor)
          .order("creado_en", { ascending: false })
          .order("id")
          .range(desde, hasta),
      paginaPedida(paginaParametro),
    ),
    // Conteos en la base (índice organizacion_id, estado): antes se traía el estado de todas las solicitudes.
    Promise.all(
      FILTROS.map(async (f) => (await supabase.from("solicitudes").select("id", { count: "exact", head: true }).eq("estado", f.valor)).count ?? 0),
    ),
  ]);
  const cuenta = (e: string) => cuentas[FILTROS.findIndex((f) => f.valor === e)] ?? 0;
  const url = (n: number) => conParametros("/alumnos/solicitudes", { estado: elegido.valor === "nueva" ? undefined : elegido.valor, pagina: n });

  return (
    <>
      <nav aria-label="Filtrar solicitudes" className={`${claseSegmentado} mb-4 max-w-full overflow-x-auto [scrollbar-width:none]`}>
        {FILTROS.map((f) => (
          <Link
            key={f.valor}
            href={f.valor === "nueva" ? "/alumnos/solicitudes" : `/alumnos/solicitudes?estado=${f.valor}`}
            scroll={false}
            aria-current={f === elegido ? "true" : undefined}
            className={`${claseSegmento(f === elegido)} inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap`}
          >
            {f.texto}
            <span className={`cifra text-xs ${f === elegido ? "text-sobre-tinta/70" : "text-tenue"}`}>{cuenta(f.valor)}</span>
          </Link>
        ))}
      </nav>

      {error ? (
        <Aviso>No se pudieron cargar las solicitudes. Recarga la página.</Aviso>
      ) : !solicitudes.length ? (
        <Vacio
          icono={<Inbox aria-hidden className="size-5" />}
          titulo={elegido.valor === "nueva" ? "No hay solicitudes nuevas" : `No hay solicitudes ${elegido.texto.toLowerCase()}`}
          texto={
            elegido.valor === "nueva"
              ? "Comparte el enlace de tu página pública (en Ajustes): lo que envíen llegará aquí."
              : "Aparecerán aquí cuando las tengas."
          }
          accion={elegido.valor === "nueva" ? <EnlaceBoton href="/configuracion?seccion=espacio" variante="secundario">Configurar mi página</EnlaceBoton> : undefined}
        />
      ) : (
        <ul className="grid gap-3 sm:gap-4 lg:grid-cols-2">
          {solicitudes.map((s) => (
            <li key={s.id} className="h-full min-w-0">
                <Tarjeta className="flex h-full flex-col gap-4 p-4 sm:p-5">
                  <div className="flex flex-wrap items-start gap-3">
                    <Avatar id={s.id} nombres={s.nombres} apellidos={s.apellidos} />
                    <div className="min-w-0 flex-1 basis-40">
                      <h2 className="titulo-display text-2xl leading-none [overflow-wrap:anywhere]">
                        {s.nombres} {s.apellidos}
                      </h2>
                      <p className="cifra mt-1 text-xs text-tenue">{fechaHora(s.creado_en)}</p>
                    </div>
                    {/* Quien quiere entrenar es lo que hay que atender ya: marca de acento. Una pregunta, marca tenue. */}
                    <span className="inline-flex h-6 shrink-0 items-center gap-1.5 rounded-[var(--radius-chip)] bg-hueso px-2 text-xs font-medium">
                      <span aria-hidden className={`size-1.5 ${s.tipo === "registro" ? "bg-acento" : "bg-tenue/60"}`} />
                      {s.tipo === "registro" ? "Quiere entrenar" : "Pregunta"}
                    </span>
                  </div>

                  {(s.objetivo || s.mensaje || s.fecha_nacimiento || s.lesiones) && (
                    <div className="space-y-3 text-sm">
                      {(s.objetivo || s.fecha_nacimiento) && (
                        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1.5 border-y border-linea py-2.5">
                          {s.objetivo && (
                            <>
                              <dt className="etiqueta self-center">Objetivo</dt>
                              <dd>{ETIQUETA_TIPO_OBJETIVO[s.objetivo] ?? s.objetivo}</dd>
                            </>
                          )}
                          {s.fecha_nacimiento && (
                            <>
                              <dt className="etiqueta self-center">Nació</dt>
                              <dd>
                                <span className="cifra">{fechaCorta(s.fecha_nacimiento)}</span>
                                {edad(s.fecha_nacimiento) !== null && <span className="text-tenue"> · <span className="cifra">{edad(s.fecha_nacimiento)}</span> años</span>}
                              </dd>
                            </>
                          )}
                        </dl>
                      )}
                      {s.lesiones && (
                        <div className="rounded-[var(--radius-control)] border border-l-[3px] border-aviso/30 border-l-aviso bg-aviso/[0.06] px-3 py-2.5">
                          <p className="etiqueta mb-1 text-aviso">Lesiones o molestias</p>
                          <p className="whitespace-pre-line text-grafito">{s.lesiones}</p>
                        </div>
                      )}
                      {s.mensaje && (
                        <blockquote className="border-l-2 border-linea-fuerte pl-3 whitespace-pre-line text-grafito">{s.mensaje}</blockquote>
                      )}
                    </div>
                  )}

                  <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-sm">
                    {s.correo && (
                      <li>
                        <a href={`mailto:${encodeURIComponent(s.correo)}`} className="inline-flex items-center gap-1.5 underline-offset-2 hover:underline">
                          <Mail aria-hidden className="size-4 shrink-0 text-tenue" /> <span className="break-all">{s.correo}</span>
                        </a>
                      </li>
                    )}
                    {s.telefono && (
                      <>
                        <li>
                          <a href={`tel:${s.telefono}`} className="inline-flex items-center gap-1.5 underline-offset-2 hover:underline">
                            <Phone aria-hidden className="size-4 text-tenue" /> <span className="cifra">{s.telefono}</span>
                          </a>
                        </li>
                        <li>
                          <a href={enlaceWhatsapp(s.telefono)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 underline-offset-2 hover:underline">
                            <MessageCircle aria-hidden className="size-4 text-tenue" /> WhatsApp
                          </a>
                        </li>
                      </>
                    )}
                  </ul>

                  <div className="mt-auto border-t border-linea pt-4">
                    {s.estado === "aceptada" ? (
                      s.alumno_id ? (
                        <EnlaceBoton href={`/alumnos/${s.alumno_id}`} variante="secundario">
                          Ver alumno
                        </EnlaceBoton>
                      ) : (
                        <p className="text-sm text-tenue">El alumno creado ya no existe.</p>
                      )
                    ) : (
                      <AccionesSolicitud
                        estado={s.estado}
                        principal={s.tipo === "registro"}
                        aceptar={aceptarSolicitud.bind(null, s.id)}
                        descartar={cambiarEstadoSolicitud.bind(null, s.id, "descartada")}
                        restaurar={cambiarEstadoSolicitud.bind(null, s.id, "nueva")}
                      />
                    )}
                  </div>
                </Tarjeta>
            </li>
          ))}
        </ul>
      )}
      {total > POR_PAGINA && (
        <Tarjeta className="mt-4 overflow-hidden [&>nav]:border-t-0">
          <Paginacion pagina={pagina} total={total} porPagina={POR_PAGINA} href={url} />
        </Tarjeta>
      )}
    </>
  );
}
