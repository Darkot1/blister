import Link from "next/link";
import { ClipboardList, Dumbbell, LineChart, Ruler, Scale } from "lucide-react";
import { Encabezado } from "@/components/comunes/encabezado";
import { Avatar } from "@/components/ui/avatar";
import { EnlaceBoton } from "@/components/ui/boton";
import { CabeceraTarjeta, Lista, Tarjeta, Vacio } from "@/components/ui/tarjeta";
import type { FilaResumen, progresoAlumno } from "@/lib/entrenamiento/progreso";
import { fechaCorta, fechaSinAnio, numero } from "@/lib/formato";
import { BarrasSemanas } from "./barras-semanas";
import { PanelCuerpo, type SerieCuerpo } from "./panel-cuerpo";
import { PanelRendimiento } from "./panel-rendimiento";
import { VolumenGrupos } from "./volumen-grupos";
import { SelectorAlumno } from "./selector-alumno";
import { Cifra } from "./cifra";
import { conSigno } from "./formato";

export type DatosProgreso = NonNullable<Awaited<ReturnType<typeof progresoAlumno>>>;

export function VistaAlumno({ datos, ejercicioId, filas }: { datos: DatosProgreso; ejercicioId: string | null; filas: FilaResumen[] }) {
  const { alumno, objetivo, peso, grasa, medidas, asistencia90, sesiones, semanas, ejercicios, ultimaMedicion, gruposSemana } = datos;
  const nombre = `${alumno.nombres} ${alumno.apellidos}`;
  const pesoActual = peso.at(-1);
  const grasaActual = grasa.at(-1);
  const ultimas4 = semanas.slice(-4).reduce((t, s) => t + s.valor, 0);
  const elegido = ejercicios.find((e) => e.ejercicioId === ejercicioId) ?? ejercicios.find((e) => e.serie.length >= 2) ?? ejercicios[0];
  const metaPeso = objetivo?.valor_meta !== null && objetivo?.valor_meta !== undefined && /kg/i.test(objetivo.unidad ?? "") ? objetivo.valor_meta : null;
  // Series del cuerpo con dos o más mediciones: la primera (peso, si la hay) abre la gráfica.
  const seriesCuerpo: SerieCuerpo[] = [
    {
      clave: "peso",
      texto: "Peso",
      titulo: `Peso de ${nombre}`,
      unidad: "kg",
      puntos: peso,
      referencia: metaPeso !== null ? { valor: metaPeso, etiqueta: `Meta ${numero(metaPeso)} kg` } : undefined,
    },
    { clave: "grasa", texto: "Grasa", titulo: `Grasa corporal de ${nombre}`, unidad: "%", puntos: grasa },
    ...medidas.map((m) => ({ clave: m.clave, texto: m.etiqueta, titulo: `${m.etiqueta} de ${nombre}`, unidad: "cm", puntos: m.puntos })),
  ].filter((s) => s.puntos.length >= 2);

  return (
    <>
      <Encabezado
        volver={{ href: "/progreso", texto: "Todos los alumnos" }}
        titulo={nombre}
        figura={<Avatar id={alumno.id} nombres={alumno.nombres} apellidos={alumno.apellidos} tamano="xl" />}
        descripcion={objetivo ? `Objetivo: ${objetivo.nombre}${objetivo.fecha_meta ? ` · meta al ${fechaCorta(objetivo.fecha_meta)}` : ""}` : "Sin objetivo principal definido"}
        acciones={
          <>
            {filas.length > 1 && <SelectorAlumno alumnos={filas.map((f) => ({ id: f.id, nombre: f.nombre }))} actual={alumno.id} />}
            <EnlaceBoton href={`/alumnos/${alumno.id}`} variante="secundario">
              Ficha y mediciones
            </EnlaceBoton>
          </>
        }
      />

      {/* Cifras clave */}
      <div className="mb-4 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Cifra
          etiqueta="Peso actual"
          valor={pesoActual ? numero(pesoActual.valor) : "—"}
          unidad={pesoActual ? "kg" : ""}
          contexto={
            peso.length > 1
              ? `${conSigno(pesoActual!.valor - peso[0].valor)} kg desde el ${fechaSinAnio(peso[0].fecha)}${metaPeso !== null ? ` · meta ${numero(metaPeso)} kg` : ""}`
              : pesoActual
                ? `Medido el ${fechaSinAnio(pesoActual.fecha)}`
                : "Sin mediciones de peso"
          }
          oscura
          ancha
        />
        <Cifra
          etiqueta="Grasa corporal"
          valor={grasaActual ? numero(grasaActual.valor) : "—"}
          unidad={grasaActual ? "%" : ""}
          contexto={grasa.length > 1 ? `${conSigno(grasaActual!.valor - grasa[0].valor)} puntos desde el inicio` : "Sin datos suficientes"}
        />
        <Cifra
          etiqueta="Sesiones"
          valor={String(ultimas4)}
          unidad="en 4 semanas"
          contexto={`${sesiones.length} registradas en total`}
        />
        <Cifra
          etiqueta="Asistencia · 90 días"
          valor={asistencia90.porcentaje === null ? "—" : String(asistencia90.porcentaje)}
          unidad={asistencia90.porcentaje === null ? "" : "%"}
          contexto={
            asistencia90.hechas + asistencia90.faltas
              ? `${asistencia90.hechas} hechas, ${asistencia90.faltas} ${asistencia90.faltas === 1 ? "falta" : "faltas"}`
              : "Sin citas resueltas"
          }
          ancha
        />
      </div>

      <div className="mb-4 grid gap-3 sm:gap-4 lg:grid-cols-3">
        <Tarjeta className="overflow-hidden lg:col-span-2">
          <section aria-labelledby="titulo-peso">
            <CabeceraTarjeta
              id="titulo-peso"
              titulo="Cuerpo"
              accion={ultimaMedicion && <span className="text-xs text-tenue">Última medición: <span className="cifra text-grafito">{fechaSinAnio(ultimaMedicion)}</span></span>}
            />
            <div className="p-4 sm:p-5">
              {seriesCuerpo.length ? (
                <PanelCuerpo series={seriesCuerpo} />
              ) : (
                <Vacio
                  icono={<Scale aria-hidden className="size-5" />}
                  titulo="Hacen falta dos mediciones"
                  texto="Con dos o más mediciones de peso, grasa o perímetros verás aquí cómo cambian."
                  accion={<EnlaceBoton href={`/alumnos/${alumno.id}`} variante="secundario">Registrar medición</EnlaceBoton>}
                />
              )}
            </div>
          </section>
        </Tarjeta>
        <Tarjeta className="overflow-hidden">
          <section aria-labelledby="titulo-constancia">
            <CabeceraTarjeta id="titulo-constancia" titulo="Constancia" accion={<span className="text-xs text-tenue">Sesiones por semana</span>} />
            <div className="p-4 sm:p-5">
              <BarrasSemanas datos={semanas} />
            </div>
          </section>
        </Tarjeta>
      </div>

      {/* Rendimiento por ejercicio */}
      <Tarjeta className="mb-4 overflow-hidden">
        <section aria-labelledby="titulo-rendimiento">
          <CabeceraTarjeta id="titulo-rendimiento" titulo="Rendimiento por ejercicio" accion={<span className="text-xs text-tenue">Toca un ejercicio para compararlo</span>} />
          {ejercicios.length === 0 ? (
            <div className="p-4 sm:p-5">
              <Vacio
                icono={<LineChart aria-hidden className="size-5" />}
                titulo="Aún no hay sesiones registradas"
                texto="Cuando registres lo que hizo en cada sesión (peso y repeticiones), aquí verás cómo progresa en cada ejercicio."
                accion={<EnlaceBoton href="/calendario" variante="secundario">Ir al calendario</EnlaceBoton>}
              />
            </div>
          ) : (
            <PanelRendimiento ejercicios={ejercicios} inicial={elegido.ejercicioId} />
          )}
        </section>
      </Tarjeta>

      {/* Volumen semanal por grupo muscular */}
      {gruposSemana !== null && (
        <Tarjeta className="mb-4 overflow-hidden">
          <section aria-labelledby="titulo-grupos">
            <CabeceraTarjeta id="titulo-grupos" titulo="Series por grupo muscular" accion={<span className="text-xs text-tenue">Por semana · principal 1, secundario ½</span>} />
            <div className="p-4 sm:p-5">
              {gruposSemana.length ? (
                <VolumenGrupos grupos={gruposSemana} />
              ) : (
                <Vacio
                  icono={<Dumbbell aria-hidden className="size-5" />}
                  titulo="Sin series en las últimas 8 semanas"
                  texto="Cuando registre sesiones, aquí verás cuántas series semanales recibe cada grupo muscular."
                />
              )}
            </div>
          </section>
        </Tarjeta>
      )}

      <div className="grid gap-3 sm:gap-4 lg:grid-cols-2">
        <Tarjeta className="overflow-hidden">
          <section aria-labelledby="titulo-medidas">
            <CabeceraTarjeta id="titulo-medidas" titulo="Medidas" />
            {medidas.length === 0 ? (
              <div className="p-4 sm:p-5">
                <Vacio icono={<Ruler aria-hidden className="size-5" />} titulo="Sin perímetros registrados" texto="Cintura, cadera, brazos… se registran junto con el peso en la ficha del alumno." />
              </div>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-linea bg-hueso/50 text-left">
                    <th scope="col" className="etiqueta px-4 py-2 font-medium sm:px-5">Medida</th>
                    <th scope="col" className="etiqueta px-2 py-2 text-right font-medium">Inicio</th>
                    <th scope="col" className="etiqueta px-2 py-2 text-right font-medium">Actual</th>
                    <th scope="col" className="etiqueta px-4 py-2 text-right font-medium sm:px-5">Cambio</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-linea">
                  {medidas.map((m) => (
                    <tr key={m.clave}>
                      <th scope="row" className="px-4 py-2.5 text-left font-normal sm:px-5">{m.etiqueta}</th>
                      <td className="cifra px-2 py-2.5 text-right text-tenue">{numero(m.inicial)}</td>
                      <td className="cifra px-2 py-2.5 text-right">{numero(m.actual)}</td>
                      <td className="cifra px-4 py-2.5 text-right font-semibold sm:px-5">{m.mediciones > 1 ? `${conSigno(m.actual - m.inicial)} cm` : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        </Tarjeta>

        <Tarjeta className="overflow-hidden">
          <section aria-labelledby="titulo-historial">
            <CabeceraTarjeta id="titulo-historial" titulo="Historial de sesiones" accion={sesiones.length > 0 && <span className="cifra text-xs text-tenue">{sesiones.length}</span>} />
            {sesiones.length === 0 ? (
              <div className="p-4 sm:p-5">
                <Vacio icono={<ClipboardList aria-hidden className="size-5" />} titulo="Sin sesiones registradas" texto="Abre una cita de entrenamiento en el calendario y usa «Registrar sesión»." />
              </div>
            ) : (
              <Lista className="max-h-96 overflow-y-auto">
                {sesiones.slice(0, 50).map((s) => (
                  <li key={s.id}>
                    <Link href={`/sesiones/${s.id}`} className="grid grid-cols-[5rem_minmax(0,1fr)_auto] items-center gap-3 px-4 py-2.5 transition-colors duration-150 hover:bg-hueso/40 sm:px-5">
                      <span className="cifra text-sm text-tenue">{fechaSinAnio(s.fecha)}</span>
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium">{s.dia ?? "Sesión libre"}</span>
                        <span className="block text-xs text-tenue">
                          <span className="cifra">{s.ejercicios.length}</span> {s.ejercicios.length === 1 ? "ejercicio" : "ejercicios"}
                          {s.ejercicios.length > 0 && (
                            <>
                              {" · "}
                              <span className="cifra">{numero(s.ejercicios.reduce((t, e) => t + e.volumenKg, 0) / 1000, 1)} t</span> de volumen
                            </>
                          )}
                        </span>
                      </span>
                      <span className="cifra text-xs text-tenue">{s.rpe !== null ? `RPE ${numero(s.rpe)}` : ""}</span>
                    </Link>
                  </li>
                ))}
              </Lista>
            )}
          </section>
        </Tarjeta>
      </div>
    </>
  );
}
