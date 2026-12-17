import Link from "next/link";
import { ChevronRight, Users } from "lucide-react";
import { Encabezado } from "@/components/comunes/encabezado";
import { Avatar } from "@/components/ui/avatar";
import { EnlaceBoton } from "@/components/ui/boton";
import { Lista, Tarjeta, Vacio, claseSegmentado, claseSegmento } from "@/components/ui/tarjeta";
import { conParametros } from "@/components/ui/paginacion";
import type { FilaResumen } from "@/lib/entrenamiento/progreso";
import { fechaSinAnio, numero } from "@/lib/formato";
import { conSigno } from "./formato";

const FILTROS = [
  { valor: "", texto: "Todos", cumple: () => true },
  { valor: "medir", texto: "Sin medir hace 30+ días", cumple: (f: FilaResumen) => f.diasSinMedir === null || f.diasSinMedir >= 30 },
  { valor: "inactivos", texto: "Sin sesiones en 30 días", cumple: (f: FilaResumen) => f.sesiones30 === 0 },
];

/** Todos los alumnos activos, con lo justo para saber a quién atender. */
export function Resumen({ filas, filtro }: { filas: FilaResumen[]; filtro: string }) {
  const elegido = FILTROS.find((f) => f.valor === filtro) ?? FILTROS[0];
  const visibles = filas.filter(elegido.cumple);
  return (
    <>
      <Encabezado
        titulo="Progreso"
        miga="Entrenamiento"
        descripcion="Peso, medidas, constancia y rendimiento de cada alumno. Elige uno para ver el detalle."
      />
      {filas.length === 0 ? (
        <Vacio
          icono={<Users aria-hidden className="size-5" />}
          titulo="Aún no hay alumnos activos"
          texto="Registra a tus alumnos y sus mediciones para empezar a ver su progreso."
          accion={<EnlaceBoton href="/alumnos/nuevo">Registrar alumno</EnlaceBoton>}
        />
      ) : (
        <>
          <nav aria-label="Filtrar alumnos" className={`${claseSegmentado} mb-4 max-w-full overflow-x-auto [scrollbar-width:none]`}>
            {FILTROS.map((f) => (
              <Link
                key={f.valor}
                href={conParametros("/progreso", { filtro: f.valor })}
                aria-current={f === elegido ? "true" : undefined}
                className={`${claseSegmento(f === elegido)} inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap`}
              >
                {f.texto}
                <span className={`cifra text-xs ${f === elegido ? "text-sobre-tinta/70" : "text-tenue"}`}>{filas.filter(f.cumple).length}</span>
              </Link>
            ))}
          </nav>
          <Tarjeta className="overflow-hidden">
            <div
              aria-hidden
              className="hidden grid-cols-[minmax(0,2fr)_8rem_8rem_7rem_7rem_1rem] gap-4 border-b border-linea bg-hueso/50 px-4 py-2.5 md:grid"
            >
              <span className="etiqueta">Alumno</span>
              <span className="etiqueta text-right">Peso</span>
              <span className="etiqueta">Última medición</span>
              <span className="etiqueta text-right">Sesiones 30 d</span>
              <span className="etiqueta text-right">Asistencia</span>
              <span />
            </div>
            {visibles.length === 0 ? (
              <div className="p-4">
                <Vacio titulo="Nadie pendiente" texto="Ningún alumno cae en este filtro. Buena señal." />
              </div>
            ) : (
              <Lista>
                {visibles.map((f) => (
                  <li key={f.id}>
                    <Link
                      href={`/progreso?alumno=${f.id}`}
                      className="group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-4 py-2.5 transition-colors duration-150 hover:bg-hueso/40 md:grid-cols-[minmax(0,2fr)_8rem_8rem_7rem_7rem_1rem]"
                    >
                      <span className="flex min-w-0 items-center gap-3">
                        <Avatar id={f.id} nombres={f.nombres} apellidos={f.apellidos} tamano="sm" />
                        <span className="truncate text-sm font-medium">{f.nombre}</span>
                      </span>
                      <span className="text-right text-sm">
                        <span className="cifra">{f.pesoActual !== null ? numero(f.pesoActual) : "—"}</span>
                        {f.pesoActual !== null && <span className="ml-1 font-mono text-[0.7rem] text-tenue">kg</span>}
                        {f.cambioPeso !== null && <span className="cifra block text-xs text-tenue">{conSigno(f.cambioPeso)} kg</span>}
                      </span>
                      <MarcaMedicion fecha={f.ultimaMedicion} dias={f.diasSinMedir} />
                      <span className="cifra hidden text-right text-sm md:block">{f.sesiones30}</span>
                      <span className="cifra hidden text-right text-sm md:block">{f.asistencia30 === null ? "—" : `${f.asistencia30} %`}</span>
                      <ChevronRight aria-hidden className="hidden size-4 text-tenue transition-transform duration-150 ease-salida group-hover:translate-x-0.5 md:block" />
                    </Link>
                  </li>
                ))}
              </Lista>
            )}
            <p className="border-t border-linea bg-hueso/50 px-4 py-2.5 text-xs text-tenue">
              <span className="cifra">{visibles.length} de {filas.length}</span> alumnos activos · asistencia = citas hechas sobre hechas + faltas
            </p>
          </Tarjeta>
        </>
      )}
    </>
  );
}

/** Última medición: con 30 días o más (o nunca), marca cuadrada de aviso + texto; si no, la fecha tenue. */
function MarcaMedicion({ fecha, dias }: { fecha: string | null; dias: number | null }) {
  const vencida = dias === null || dias >= 30;
  return (
    <span className={`col-span-2 flex items-start gap-2 text-sm md:col-span-1 ${vencida ? "text-aviso" : "text-tenue"}`}>
      {vencida && <span aria-hidden className="mt-[0.45rem] size-1.5 shrink-0 bg-aviso" />}
      <span>
        <span className="md:hidden">Medición: </span>
        <span className="cifra">{fecha ? fechaSinAnio(fecha) : "Nunca"}</span>
        {dias !== null && dias >= 30 && <span className="cifra block text-xs">hace {dias} días</span>}
      </span>
    </span>
  );
}
