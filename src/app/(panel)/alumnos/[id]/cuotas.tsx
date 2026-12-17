import { ChevronDown, Wallet } from "lucide-react";
import { BotonAccion } from "@/components/ui/boton-accion";
import { CabeceraTarjeta, Tarjeta } from "@/components/ui/tarjeta";
import { hoyLocal } from "@/lib/calendario";
import {
  ETIQUETA_METODO,
  diasParaVencer,
  montoTexto,
  textoVencimiento,
} from "@/lib/cuotas";
import { fechaCorta } from "@/lib/formato";
import { obtenerContexto, type Contexto } from "@/lib/sesion";
import {
  borrarCuota,
  crearCuota,
  deshacerPago,
  registrarPago,
} from "../cuotas-acciones";
import { NuevaCuota, RegistrarPago } from "./cuotas-formulario";

/** Pagos que se muestran plegados: los más recientes. */
const PAGADAS_VISIBLES = 12;

/**
 * Cuotas del alumno: las pendientes (las vencidas en rojo, las que vencen en 3 días en ámbar) con el botón
 * para registrar el pago, y plegados los últimos pagos. El recordatorio por Telegram sale de la base.
 */
export async function CuotasAlumno({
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
  const { usuarioId, organizacionId } = await obtenerContexto();
  const [
    { data: pendientes },
    { data: pagadas, count: totalPagadas },
    { data: membresia },
  ] = await Promise.all([
    supabase
      .from("cuotas")
      .select("*")
      .eq("alumno_id", alumnoId)
      .is("pagada_en", null)
      .order("vence_el")
      .order("id")
      .limit(50),
    supabase
      .from("cuotas")
      .select("*", { count: "exact" })
      .eq("alumno_id", alumnoId)
      .not("pagada_en", "is", null)
      .order("pagada_en", { ascending: false })
      .limit(PAGADAS_VISIBLES),
    supabase
      .from("miembros_organizacion")
      .select("rol")
      .eq("organizacion_id", organizacionId)
      .eq("usuario_id", usuarioId)
      .maybeSingle(),
  ]);
  const puedeBorrar =
    membresia?.rol === "propietario" || membresia?.rol === "admin";
  const hoy = hoyLocal();
  const lista = pendientes ?? [];
  const ultima = lista.at(-1) ?? pagadas?.[0];
  const vencidas = lista.filter(
    (c) => diasParaVencer(c.vence_el, hoy) < 0,
  ).length;

  if (archivado && !lista.length && !pagadas?.length) return null;

  return (
    <Tarjeta className="mb-4 min-w-0 overflow-hidden">
      <section
        id="cuotas"
        aria-labelledby="titulo-cuotas"
        className="scroll-mt-20"
      >
        <CabeceraTarjeta
          id="titulo-cuotas"
          titulo={`Cuotas${vencidas ? ` · ${vencidas} ${vencidas === 1 ? "vencida" : "vencidas"}` : lista.length ? ` · ${lista.length} por cobrar` : ""}`}
          accion={
            archivado ? undefined : (
              <NuevaCuota
                accion={crearCuota.bind(null, alumnoId)}
                hoy={hoy}
                moneda={ultima?.moneda}
                monto={ultima?.monto}
              />
            )
          }
        />

        {lista.length ? (
          <ul className="divide-y divide-linea">
            {lista.map((c) => {
              const dias = diasParaVencer(c.vence_el, hoy);
              const tono =
                dias < 0
                  ? "text-peligro"
                  : dias <= 3
                    ? "text-aviso"
                    : "text-tenue";
              const marca =
                dias < 0
                  ? "bg-peligro"
                  : dias <= 3
                    ? "bg-aviso"
                    : "border border-linea-fuerte";
              return (
                <li
                  key={c.id}
                  className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3"
                >
                  <span
                    aria-hidden
                    className={`size-2 shrink-0 rounded-[1px] ${marca}`}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-baseline gap-x-2">
                      <span className="text-sm font-semibold">
                        {c.concepto}
                      </span>
                      <span className="cifra text-sm">
                        {montoTexto(c.monto, c.moneda)}
                      </span>
                    </p>
                    <p className={`text-xs ${tono}`}>
                      {textoVencimiento(c.vence_el, hoy)} ·{" "}
                      {fechaCorta(c.vence_el)}
                      {c.notas && (
                        <span className="text-tenue"> · {c.notas}</span>
                      )}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <RegistrarPago
                      accion={registrarPago.bind(null, c.id)}
                      resumen={`${c.concepto} de ${nombre}: ${montoTexto(c.monto, c.moneda)}, vence el ${fechaCorta(c.vence_el)}.`}
                    />
                    {puedeBorrar && (
                      <BotonAccion
                        accion={borrarCuota.bind(null, c.id)}
                        variante="secundario"
                        className="h-8 px-3"
                        confirmacion={{
                          titulo: "¿Borrar esta cuota?",
                          texto: `${c.concepto} · ${montoTexto(c.monto, c.moneda)}. Úsalo solo si se anotó por error.`,
                          textoConfirmar: "Borrar",
                        }}
                      >
                        Borrar
                      </BotonAccion>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="flex items-start gap-2.5 px-4 py-5 text-sm text-tenue">
            <Wallet aria-hidden className="mt-0.5 size-4 shrink-0" />
            {pagadas?.length
              ? `${nombre} está al día.`
              : `Anota aquí lo que te paga ${nombre}: cuánto y cuándo vence. Al marcar un pago puedes dejar lista la cuota del mes siguiente.`}
          </p>
        )}

        {pagadas && pagadas.length > 0 && (
          <details className="plegable group border-t border-linea">
            <summary className="etiqueta flex cursor-pointer list-none items-center justify-between px-4 py-2.5 transition-colors hover:text-tinta">
              Pagos · {totalPagadas ?? pagadas.length}
              <ChevronDown
                aria-hidden
                className="size-4 transition-transform duration-200 ease-salida group-open:rotate-180"
              />
            </summary>
            <ul className="divide-y divide-linea border-t border-linea">
              {pagadas.map((c) => (
                <li
                  key={c.id}
                  className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5 text-grafito"
                >
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
                      <span className="font-medium">{c.concepto}</span>
                      <span className="cifra">
                        {montoTexto(c.monto, c.moneda)}
                      </span>
                    </p>
                    <p className="text-xs text-tenue">
                      Pagó el {fechaCorta(c.pagada_en)}
                      {c.metodo && ` · ${ETIQUETA_METODO[c.metodo]}`} · vencía
                      el {fechaCorta(c.vence_el)}
                    </p>
                  </div>
                  <BotonAccion
                    accion={deshacerPago.bind(null, c.id)}
                    variante="secundario"
                    className="h-8 px-3"
                    confirmacion={{
                      titulo: "¿Deshacer este pago?",
                      texto:
                        "La cuota vuelve a quedar por cobrar. Si al pagarla se creó la del mes siguiente, esa se queda.",
                      textoConfirmar: "Deshacer",
                    }}
                  >
                    Deshacer
                  </BotonAccion>
                </li>
              ))}
            </ul>
          </details>
        )}
      </section>
    </Tarjeta>
  );
}
