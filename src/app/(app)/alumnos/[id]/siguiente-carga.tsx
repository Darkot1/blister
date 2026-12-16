import { TrendingDown, TrendingUp, Minus } from "lucide-react";
import { BotonAccion } from "@/components/ui/boton-accion";
import { CabeceraTarjeta, Tarjeta } from "@/components/ui/tarjeta";
import { cargarPlan } from "@/lib/entrenamiento/cargar";
import { sugerirCarga, type Sugerencia, type Unidad } from "@/lib/entrenamiento/progresion";
import { historialSesiones } from "@/lib/entrenamiento/sesiones";
import { fechaCorta, numero } from "@/lib/formato";
import type { Contexto } from "@/lib/sesion";
import { usarCargaSugerida } from "../acciones";

const A_KG = 0.45359237;
/** Bloques donde la carga no se progresa por peso. */
const SIN_CARGA = new Set(["calentamiento", "movilidad", "cardio", "enfriamiento"]);

type Fila = {
  planEjercicioId: string;
  nombre: string;
  unidad: Unidad;
  pesoPlan: number | null;
  fecha: string;
  hechas: string;
  sugerencia: Exclude<Sugerencia, { accion: "sin_datos" }>;
};

/**
 * Siguiente carga: para cada ejercicio del plan activo, lo que hizo la última vez y el peso que Blister
 * propone para la próxima. El entrenador decide si lo pasa al plan.
 */
export async function SiguienteCarga({
  supabase,
  alumnoId,
  nombre,
  archivado,
}: {
  supabase: Contexto["supabase"];
  alumnoId: string;
  nombre: string;
  archivado: boolean;
}) {
  if (archivado) return null;
  const { data: activo } = await supabase.from("planes").select("id").eq("alumno_id", alumnoId).eq("estado", "activo").maybeSingle();
  if (!activo) return null;
  const [plan, { sesiones, nombres }] = await Promise.all([cargarPlan(supabase, activo.id), historialSesiones(supabase, alumnoId, 40)]);
  if (!plan || !sesiones.length) return null;

  const vistos = new Set<string>();
  const filas: Fila[] = [];
  for (const dia of plan.dias) {
    for (const bloque of dia.bloques) {
      if (SIN_CARGA.has(bloque.tipo)) continue;
      for (const e of bloque.ejercicios) {
        if (vistos.has(e.ejercicio_id)) continue;
        vistos.add(e.ejercicio_id);
        // La última sesión completada donde hizo este ejercicio (historialSesiones viene de la más reciente).
        let ultima: { fecha: string; hechas: { pesoKg: number | null; reps: number | null; rpe: number | null }[] } | null = null;
        for (const s of sesiones) {
          const hecho = s.ejercicios.find((x) => x.ejercicioId === e.ejercicio_id);
          if (hecho) {
            ultima = { fecha: s.fecha, hechas: hecho.hechas };
            break;
          }
        }
        if (!ultima) continue;
        const unidad = e.unidad_peso as Unidad;
        const enUnidad = (kg: number | null) => (kg === null ? null : unidad === "lb" ? kg / A_KG : kg);
        const hechas = ultima.hechas.map((h) => ({ peso: enUnidad(h.pesoKg), reps: h.reps, rpe: h.rpe }));
        const sugerencia = sugerirCarga({ repeticiones: e.repeticiones, rir: e.rir, unidad }, hechas);
        if (sugerencia.accion === "sin_datos") continue;
        filas.push({
          planEjercicioId: e.id,
          nombre: nombres.get(e.ejercicio_id) ?? "Ejercicio",
          unidad,
          pesoPlan: e.peso,
          fecha: ultima.fecha,
          hechas: resumen(hechas, unidad),
          sugerencia,
        });
      }
    }
  }
  if (!filas.length) return null;

  return (
    <Tarjeta className="mb-4 overflow-hidden">
      <section aria-labelledby="titulo-siguiente-carga">
        <CabeceraTarjeta id="titulo-siguiente-carga" titulo="Siguiente carga" />
        <p className="px-5 pt-3 pb-1 text-sm text-tenue">
          Según lo que {nombre} hizo la última vez y cuánto le sobraba en cada serie. Tú decides si lo pasas al plan.
        </p>
        <ul className="divide-y divide-linea">
          {filas.map((f) => (
            <li key={f.planEjercicioId} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
              <div className="min-w-0">
                <p className="font-medium">{f.nombre}</p>
                <p className="cifra text-xs text-tenue">
                  {fechaCorta(f.fecha)}: {f.hechas}
                </p>
                <p className="mt-1 text-sm text-grafito">{f.sugerencia.motivo}</p>
              </div>
              <Accion fila={f} alumnoId={alumnoId} />
            </li>
          ))}
        </ul>
      </section>
    </Tarjeta>
  );
}

function Accion({ fila, alumnoId }: { fila: Fila; alumnoId: string }) {
  const { sugerencia: s, unidad } = fila;
  const peso = `${numero(s.peso, 2)} ${unidad}`;
  const Icono = s.accion === "subir" ? TrendingUp : s.accion === "bajar" ? TrendingDown : Minus;
  const texto = s.accion === "subir" ? `Subir a ${peso}` : s.accion === "bajar" ? `Bajar a ${peso}` : `Mantener ${peso}`;
  const yaEnPlan = fila.pesoPlan !== null && Math.abs(fila.pesoPlan - s.peso) < 0.01;
  return (
    <div className="flex shrink-0 flex-col items-end gap-1">
      <p className="cifra inline-flex items-center gap-1 text-sm font-medium">
        <Icono aria-hidden className="size-4" /> {texto}
      </p>
      {yaEnPlan ? (
        <p className="text-xs text-tenue">Ya está en el plan</p>
      ) : (
        <BotonAccion accion={usarCargaSugerida.bind(null, alumnoId, fila.planEjercicioId, s.peso)} textoPendiente="Guardando…" className="h-8 text-xs">
          Usar en el plan
        </BotonAccion>
      )}
    </div>
  );
}

/** "60 × 12, 12, 11 · le sobraban 2" (el esfuerzo, si lo marcó). */
function resumen(hechas: { peso: number | null; reps: number | null; rpe: number | null }[], unidad: Unidad) {
  const validas = hechas.filter((h) => h.peso !== null && h.reps !== null);
  if (!validas.length) return "sin series con peso";
  const carga = Math.max(...validas.map((h) => h.peso as number));
  const deTrabajo = validas.filter((h) => Math.abs((h.peso as number) - carga) < 0.01);
  const reservas = deTrabajo.flatMap((h) => (h.rpe !== null ? [10 - h.rpe] : []));
  const sobra = reservas.length ? ` · le sobraban ${numero(reservas.reduce((a, b) => a + b, 0) / reservas.length, 1)}` : "";
  return `${numero(carga, 2)} ${unidad} × ${deTrabajo.map((h) => h.reps).join(", ")}${sobra}`;
}
