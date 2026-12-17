import Link from "next/link";
import { ArrowRight, ArrowUpRight, CalendarPlus, Dumbbell, Inbox, UserPlus } from "lucide-react";
import { BarrasSemana } from "@/components/datos/barras-semana";
import { Avatar } from "@/components/ui/avatar";
import { CabeceraTarjeta, EnlaceTarjeta, Lista, Tarjeta } from "@/components/ui/tarjeta";
import { ETIQUETA_TIPO_OBJETIVO, fechaSinAnio } from "@/lib/formato";
import { FilaCita, type CitaResumen } from "../calendario/fila-cita";

type Persona = { id: string; nombres: string; apellidos: string; creado_en: string };
export type Solicitud = Persona & { tipo: string; objetivo: string | null };

export function Indicador({
  href,
  etiqueta,
  valor,
  unidad,
  detalle,
}: {
  href: string;
  etiqueta: string;
  valor: number;
  unidad: string;
  detalle: string;
}) {
  return (
    <Link
      href={href}
      className="group flex flex-col rounded-[var(--radius-tarjeta)] bg-superficie p-5 ring-1 ring-linea transition-[background-color,box-shadow,transform] duration-150 ease-salida hover:bg-hueso/30 hover:ring-linea-fuerte/70 active:scale-[0.985]"
    >
      <span className="flex items-center justify-between gap-2">
        <span className="etiqueta">{etiqueta}</span>
        <ArrowUpRight
          aria-hidden
          className="size-4 text-tenue transition-[color,transform] duration-150 ease-salida group-hover:translate-x-px group-hover:-translate-y-px group-hover:text-tinta"
        />
      </span>
      <span className="mt-auto flex items-baseline gap-2 pt-6 leading-none">
        <span className="cifra-display text-[3.25rem]">{valor}</span>
        <span className="font-mono text-xs text-tenue">{unidad}</span>
      </span>
      <span className="mt-2.5 text-xs text-tenue">{detalle}</span>
    </Link>
  );
}

export function CitasSemana({ semana, hoy }: { semana: { fecha: string; etiqueta: string; valor: number }[]; hoy: string }) {
  const totalSemana = semana.reduce((s, d) => s + d.valor, 0);
  return (
    <Tarjeta className="col-span-2 flex flex-col">
      <section aria-labelledby="titulo-semana" className="flex flex-1 flex-col">
        <CabeceraTarjeta
          id="titulo-semana"
          titulo="Citas esta semana"
          accion={
            <span className="text-xs text-tenue">
              <span className="cifra text-grafito">{totalSemana}</span> en total
            </span>
          }
        />
        <div className="flex-1 px-5 pt-4 pb-4">
          <BarrasSemana datos={semana} hoy={hoy} />
        </div>
      </section>
    </Tarjeta>
  );
}

export function ProximosDias({ proximas, nombre }: { proximas: CitaResumen[]; nombre: Map<string, string> }) {
  return (
    <Tarjeta className="col-span-2 overflow-hidden">
      <section aria-labelledby="titulo-proximos">
        <CabeceraTarjeta id="titulo-proximos" titulo="Próximos días" accion={<EnlaceTarjeta href="/calendario">Semana</EnlaceTarjeta>} />
        {proximas.length ? (
          <Lista ordenada>
            {proximas.slice(0, 5).map((c) => <FilaCita key={c.id} cita={c} alumno={nombre.get(c.alumno_id)} conFecha />)}
          </Lista>
        ) : (
          <p className="px-5 py-6 text-sm text-tenue">Nada agendado en la próxima semana.</p>
        )}
      </section>
    </Tarjeta>
  );
}

export function Solicitudes({ solicitudes, nuevas, paginaActiva }: { solicitudes: Solicitud[]; nuevas: number; paginaActiva: boolean }) {
  return (
    <Tarjeta className="col-span-2 overflow-hidden">
      <section aria-labelledby="titulo-solicitudes">
        <CabeceraTarjeta
          id="titulo-solicitudes"
          titulo={
            <span className="inline-flex items-center gap-2">
              Solicitudes
              {nuevas > 0 && (
                <span className="cifra grid h-5 min-w-5 place-items-center rounded-[var(--radius-chip)] bg-tinta px-1.5 text-[0.6875rem] font-semibold tracking-normal text-sobre-tinta">
                  {nuevas}
                </span>
              )}
            </span>
          }
          accion={<EnlaceTarjeta href="/alumnos/solicitudes">Todas</EnlaceTarjeta>}
        />
        {solicitudes.length ? (
          <Lista>
            {solicitudes.map((s) => (
              <li key={s.id}>
                <Link href="/alumnos/solicitudes" className="flex items-center gap-3 px-5 py-2.5 transition-colors duration-150 hover:bg-hueso/40">
                  <Avatar id={s.id} nombres={s.nombres} apellidos={s.apellidos} tamano="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">
                      {s.nombres} {s.apellidos}
                    </span>
                    <span className="block truncate text-xs text-tenue">
                      {s.tipo === "registro" ? "Quiere entrenar" : "Pregunta"}
                      {s.objetivo ? ` · ${ETIQUETA_TIPO_OBJETIVO[s.objetivo] ?? s.objetivo}` : ""}
                    </span>
                  </span>
                  <span className="cifra shrink-0 text-[0.75rem] text-tenue">{fechaSinAnio(s.creado_en)}</span>
                </Link>
              </li>
            ))}
          </Lista>
        ) : (
          <div className="flex items-start gap-3 px-5 py-5 text-sm text-tenue">
            <Inbox aria-hidden className="mt-0.5 size-4 shrink-0" />
            {paginaActiva ? (
              <p>Sin solicitudes nuevas. Comparte el enlace de tu página pública para recibir más.</p>
            ) : (
              <p>
                Activa tu{" "}
                <Link href="/configuracion/pagina" className="font-medium text-tinta underline underline-offset-2 hover:no-underline">
                  página pública
                </Link>{" "}
                para que nuevos alumnos te escriban desde un enlace.
              </p>
            )}
          </div>
        )}
      </section>
    </Tarjeta>
  );
}

export function NuevosAlumnos({ recientes }: { recientes: Persona[] }) {
  return (
    <Tarjeta className="col-span-2 overflow-hidden sm:col-span-1 lg:col-span-2">
      <section aria-labelledby="titulo-recientes">
        <CabeceraTarjeta id="titulo-recientes" titulo="Nuevos alumnos" accion={<EnlaceTarjeta href="/alumnos">Todos</EnlaceTarjeta>} />
        {recientes.length ? (
          <Lista>
            {recientes.map((a) => (
              <li key={a.id}>
                <Link href={`/alumnos/${a.id}`} className="flex items-center gap-3 px-5 py-2.5 transition-colors duration-150 hover:bg-hueso/40">
                  <Avatar id={a.id} nombres={a.nombres} apellidos={a.apellidos} tamano="sm" />
                  <span className="min-w-0 flex-1 truncate text-sm font-medium">{a.nombres} {a.apellidos}</span>
                  <span className="cifra shrink-0 text-[0.75rem] text-tenue">{fechaSinAnio(a.creado_en)}</span>
                </Link>
              </li>
            ))}
          </Lista>
        ) : (
          <p className="px-5 py-6 text-sm text-tenue">Cuando registres alumnos aparecerán aquí.</p>
        )}
      </section>
    </Tarjeta>
  );
}

/** Banda en superficie interactiva (hueso), sin color. */
export function AccesosRapidos() {
  return (
    <nav aria-labelledby="titulo-accesos" className="col-span-2 flex flex-col justify-between gap-4 rounded-[var(--radius-tarjeta)] bg-hueso/70 p-2 ring-1 ring-linea sm:col-span-1 lg:col-span-2">
      <div className="px-3 pt-3">
        <h2 id="titulo-accesos" className="etiqueta">Accesos rápidos</h2>
        <p className="titulo-display mt-2 hidden text-[1.75rem] leading-none sm:block">¿Qué hacemos ahora?</p>
      </div>
      <div className="divide-y divide-linea">
      {[
        { href: "/alumnos/nuevo", texto: "Nuevo alumno", icono: UserPlus },
        { href: "/calendario", texto: "Agendar cita", icono: CalendarPlus },
        { href: "/ejercicios", texto: "Buscar ejercicio", icono: Dumbbell },
      ].map(({ href, texto, icono: Icono }) => (
        <Link
          key={texto}
          href={href}
          className="group flex items-center gap-3 rounded-[var(--radius-control)] px-2.5 py-2.5 text-sm font-medium text-grafito transition-[color,background-color,transform] duration-150 ease-salida hover:bg-superficie hover:text-tinta active:scale-[0.98]"
        >
          <span className="grid size-8 place-items-center rounded-[var(--radius-control)] bg-superficie text-tinta ring-1 ring-linea">
            <Icono aria-hidden className="size-4" />
          </span>
          <span className="flex-1">{texto}</span>
          <ArrowRight aria-hidden className="size-4 transition-transform duration-150 ease-salida group-hover:translate-x-0.5" />
        </Link>
      ))}
      </div>
    </nav>
  );
}
