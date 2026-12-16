"use server";

import { refresh } from "next/cache";
import { obtenerContexto } from "@/lib/sesion";
import { METODOS_PAGO, esquemaCuota, type MetodoPago } from "@/lib/cuotas";
import type { EstadoFormulario } from "@/lib/validaciones/alumno";

const esId = (id: string) => /^[0-9a-f-]{36}$/i.test(id);
const CODIGOS_CON_MENSAJE = new Set(["P0001", "P0002", "22023"]);

/** Anota una cuota del alumno. RLS (cuotas_crear) comprueba que el alumno sea del espacio. */
export async function crearCuota(
  alumnoId: string,
  _: EstadoFormulario,
  formData: FormData,
): Promise<EstadoFormulario> {
  const valores = Object.fromEntries(
    ["concepto", "monto", "moneda", "vence_el", "notas"].map((c) => [
      c,
      String(formData.get(c) ?? ""),
    ]),
  );
  if (!esId(alumnoId)) return { error: "Alumno no válido.", valores };
  const datos = esquemaCuota.safeParse(valores);
  if (!datos.success) {
    const errores: Record<string, string[]> = {};
    for (const { path, message } of datos.error.issues)
      (errores[String(path[0])] ??= []).push(message);
    return { errores, valores };
  }

  const { supabase, usuarioId } = await obtenerContexto();
  const { data: alumno } = await supabase
    .from("alumnos")
    .select("organizacion_id")
    .eq("id", alumnoId)
    .maybeSingle();
  if (!alumno) return { error: "Alumno no válido.", valores };
  const { error } = await supabase
    .from("cuotas")
    .insert({
      ...datos.data,
      alumno_id: alumnoId,
      organizacion_id: alumno.organizacion_id,
      creado_por: usuarioId,
    });
  if (error)
    return {
      error: "No se pudo guardar la cuota. Inténtalo de nuevo.",
      valores,
    };
  refresh();
  return { ok: true };
}

/** Marca la cuota como pagada y, si se pide, deja creada la del mes siguiente (todo en la base, de una vez). */
export async function registrarPago(
  cuotaId: string,
  _: EstadoFormulario,
  formData: FormData,
): Promise<EstadoFormulario> {
  if (!esId(cuotaId)) return { error: "Cuota no válida." };
  const metodo = String(formData.get("metodo") ?? "");
  if (metodo && !METODOS_PAGO.includes(metodo as MetodoPago))
    return { error: "Elige cómo te pagó." };

  const { supabase } = await obtenerContexto();
  const { error } = await supabase.rpc("registrar_pago_cuota", {
    p_cuota_id: cuotaId,
    p_metodo: metodo || null,
    p_siguiente: formData.get("siguiente") === "si",
  });
  if (error)
    return {
      error:
        error.code && CODIGOS_CON_MENSAJE.has(error.code)
          ? error.message
          : "No se pudo registrar el pago. Inténtalo de nuevo.",
    };
  refresh();
  return { ok: true };
}

/** Deshace un pago marcado por error: la cuota vuelve a quedar pendiente. */
export async function deshacerPago(
  cuotaId: string,
): Promise<{ error?: string }> {
  if (!esId(cuotaId)) return { error: "Cuota no válida." };
  const { supabase } = await obtenerContexto();
  const { data, error } = await supabase
    .from("cuotas")
    .update({ pagada_en: null, metodo: null })
    .eq("id", cuotaId)
    .select("id");
  if (error || !data?.length)
    return { error: "No se pudo deshacer el pago. Inténtalo de nuevo." };
  refresh();
  return {};
}

/** Borra una cuota anotada por error. Solo propietario o admin (RLS cuotas_eliminar). */
export async function borrarCuota(
  cuotaId: string,
): Promise<{ error?: string }> {
  if (!esId(cuotaId)) return { error: "Cuota no válida." };
  const { supabase } = await obtenerContexto();
  const { data, error } = await supabase
    .from("cuotas")
    .delete()
    .eq("id", cuotaId)
    .select("id");
  if (error || !data?.length)
    return {
      error:
        "No se pudo borrar. Solo el propietario o un administrador puede borrar cuotas.",
    };
  refresh();
  return {};
}
