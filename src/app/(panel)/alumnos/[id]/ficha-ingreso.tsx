import { ClipboardCheck, ClipboardList, TriangleAlert } from "lucide-react";
import { CabeceraTarjeta, Tarjeta } from "@/components/ui/tarjeta";
import { ETIQUETA_PREGUNTA } from "@/lib/ingreso/cuestionario";
import { fechaCorta } from "@/lib/formato";
import type { Contexto } from "@/lib/sesion";
import type { TipoAceptacion } from "@/lib/supabase/tipos-bd";
import { EnlaceIngreso } from "./enlace-ingreso";

const ETIQUETA_ACEPTACION: Record<TipoAceptacion, string> = {
  datos_salud: "Datos de salud",
  riesgos_ejercicio: "Riesgos del ejercicio",
  fotos_progreso: "Fotos de progreso",
};

/**
 * Ficha de ingreso: si el alumno ya llenó el cuestionario de salud y dio las autorizaciones, con qué
 * respuestas; si no, el enlace para mandárselo. Recién agregado desde una solicitud, el enlace sale de una vez.
 */
export async function FichaIngreso({
  supabase,
  alumnoId,
  nombre,
  recienAgregado = false,
}: {
  supabase: Contexto["supabase"];
  alumnoId: string;
  nombre: string;
  /** Viene de aceptar una solicitud: se genera el enlace sin esperar el clic. */
  recienAgregado?: boolean;
}) {
  const [{ data: ingreso }, { data: cuestionario }, { data: aceptaciones }] = await Promise.all([
    supabase
      .from("ingresos_alumno")
      .select("estado, creado_en, vence_en, completado_en")
      .eq("alumno_id", alumnoId)
      .order("creado_en", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("cuestionarios_salud")
      .select("respuestas, detalle, requiere_revision, creado_en")
      .eq("alumno_id", alumnoId)
      .order("creado_en", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("aceptaciones_alumno")
      .select("tipo, aceptado, otorgada_por, acudiente_nombre, acudiente_parentesco, version_texto, creado_en")
      .eq("alumno_id", alumnoId)
      .order("creado_en", { ascending: false })
      .limit(12),
  ]);

  // La más reciente de cada tipo es la que vale.
  const vigentes = new Map<TipoAceptacion, NonNullable<typeof aceptaciones>[number]>();
  for (const a of aceptaciones ?? []) if (!vigentes.has(a.tipo)) vigentes.set(a.tipo, a);
  const acudiente = [...vigentes.values()].find((a) => a.otorgada_por === "acudiente");
  const afirmativas = cuestionario
    ? Object.entries(cuestionario.respuestas).filter(([, si]) => si).map(([id]) => ETIQUETA_PREGUNTA[id] ?? id)
    : [];
  const pendienteVigente = ingreso?.estado === "pendiente" && new Date(ingreso.vence_en) > new Date();

  return (
    <Tarjeta className="mb-4 min-w-0 overflow-hidden">
      <section id="ficha-ingreso" aria-labelledby="titulo-ficha-ingreso" className="scroll-mt-20">
        <CabeceraTarjeta id="titulo-ficha-ingreso" titulo="Ficha de ingreso" />

        {cuestionario ? (
          <div className="space-y-3 px-5 py-4">
            <p className="flex items-start gap-2.5 text-sm">
              <ClipboardCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-exito" />
              <span>
                Llenó la ficha el {fechaCorta(cuestionario.creado_en)}
                {acudiente ? ` (autorizó ${acudiente.acudiente_nombre}, ${acudiente.acudiente_parentesco})` : ""}.
              </span>
            </p>

            {cuestionario.requiere_revision ? (
              <div className="border-l-[3px] border-l-aviso bg-aviso/[0.06] px-3 py-2.5">
                <p className="flex items-center gap-2 text-sm font-medium">
                  <TriangleAlert aria-hidden className="size-4 shrink-0 text-aviso" />
                  Revisa antes de entrenar
                </p>
                {afirmativas.length > 0 && (
                  <ul className="mt-1.5 list-disc space-y-0.5 pl-5 text-sm text-grafito">
                    {afirmativas.map((t) => (
                      <li key={t}>{t}</li>
                    ))}
                  </ul>
                )}
                {cuestionario.detalle && <p className="mt-1.5 text-sm whitespace-pre-line text-grafito">«{cuestionario.detalle}»</p>}
              </div>
            ) : (
              <p className="text-sm text-grafito">Respondió que no a todas las preguntas de salud.</p>
            )}

            <ul className="flex flex-wrap gap-1.5" aria-label="Autorizaciones">
              {(Object.keys(ETIQUETA_ACEPTACION) as TipoAceptacion[]).map((tipo) => {
                const a = vigentes.get(tipo);
                const si = a?.aceptado === true;
                return (
                  <li
                    key={tipo}
                    className={`rounded-[var(--radius-chip)] px-2 py-0.5 text-xs font-medium ${si ? "bg-exito/10 text-exito" : "bg-hueso text-tenue"}`}
                  >
                    {ETIQUETA_ACEPTACION[tipo]}: {si ? "autorizó" : "no autorizó"}
                  </li>
                );
              })}
            </ul>

            <details className="text-sm">
              <summary className="cursor-pointer text-tenue hover:text-tinta">¿Pedirle que la llene de nuevo?</summary>
              <div className="mt-2">
                <EnlaceIngreso alumnoId={alumnoId} nombre={nombre} hayPendiente={pendienteVigente} />
              </div>
            </details>
          </div>
        ) : (
          <div className="space-y-3 px-5 py-4">
            <p className="flex items-start gap-2.5 text-sm text-grafito">
              <ClipboardList aria-hidden className="mt-0.5 size-4 shrink-0 text-tenue" />
              {recienAgregado && !pendienteVigente
                ? `Listo, ${nombre} ya es tu alumno. Antes de empezar, mándale su ficha de ingreso: un cuestionario corto de salud y las autorizaciones para tratar sus datos.`
                : pendienteVigente
                ? `Le mandaste el enlace el ${fechaCorta(ingreso?.creado_en)}; aún no lo llena. Vence el ${fechaCorta(ingreso?.vence_en)}.`
                : `${nombre} aún no llena su ficha de ingreso: un cuestionario corto de salud y las autorizaciones para tratar sus datos.`}
            </p>
            <EnlaceIngreso alumnoId={alumnoId} nombre={nombre} hayPendiente={pendienteVigente} generarAlAbrir={recienAgregado} />
          </div>
        )}
      </section>
    </Tarjeta>
  );
}
