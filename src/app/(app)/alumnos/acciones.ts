"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { z } from "zod";
import { obtenerContexto } from "@/lib/sesion";
import {
  esquemaAlumno,
  esquemaMedicion,
  esquemaObjetivo,
  valoresDe,
  type DatosObjetivo,
  type EstadoFormulario,
} from "@/lib/validaciones/alumno";
import { ETIQUETA_TIPO_OBJETIVO } from "@/lib/formato";
import { esquemaCondicion } from "@/lib/validaciones/condicion";
import { URL_SITIO } from "@/lib/sitio";

const ERROR_GENERICO = "No se pudo guardar. Revisa tu conexión e inténtalo de nuevo.";

const esId = (id: string) => /^[0-9a-f-]{36}$/i.test(id);

const hoyBogota = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota" }).format(new Date());

type Supabase = Awaited<ReturnType<typeof obtenerContexto>>["supabase"];

/** Valida a la vez los datos del alumno y su objetivo principal. */
function leerFormulario(formData: FormData) {
  const entrada = Object.fromEntries(formData);
  const alumno = esquemaAlumno.safeParse(entrada);
  const objetivo = esquemaObjetivo.safeParse(entrada);
  if (!alumno.success || !objetivo.success) {
    const errores = {
      ...(alumno.success ? {} : z.flattenError(alumno.error).fieldErrors),
      ...(objetivo.success ? {} : z.flattenError(objetivo.error).fieldErrors),
    };
    return { ok: false as const, estado: { errores, valores: valoresDe(formData) } satisfies EstadoFormulario };
  }
  return { ok: true as const, alumno: alumno.data, objetivo: objetivo.data };
}

/**
 * Crea, actualiza o cierra el objetivo principal activo (solo puede haber uno).
 * Devuelve un mensaje de error para el formulario, o null si se guardó.
 */
async function guardarObjetivoPrincipal(supabase: Supabase, alumnoId: string, o: DatosObjetivo) {
  const { data: actual } = await supabase
    .from("objetivos_alumno")
    .select("id, fecha_inicio")
    .eq("alumno_id", alumnoId)
    .eq("es_principal", true)
    .eq("estado", "activo")
    .maybeSingle();

  if (!o.objetivo_tipo) {
    // Se quitó el objetivo: se cancela en lugar de borrarlo, para conservar el historial.
    if (!actual) return null;
    const { error } = await supabase.from("objetivos_alumno").update({ estado: "cancelado" }).eq("id", actual.id);
    return error ? ERROR_GENERICO : null;
  }

  const inicio = actual?.fecha_inicio ?? hoyBogota();
  if (o.objetivo_fecha_meta && o.objetivo_fecha_meta < inicio) {
    return actual ? "La fecha meta no puede ser anterior al inicio del objetivo" : "La fecha meta no puede estar en el pasado";
  }

  const fila = {
    tipo: o.objetivo_tipo,
    nombre: o.objetivo_nombre ?? ETIQUETA_TIPO_OBJETIVO[o.objetivo_tipo],
    fecha_meta: o.objetivo_fecha_meta,
  };
  const { error } = actual
    ? await supabase.from("objetivos_alumno").update(fila).eq("id", actual.id)
    : await supabase.from("objetivos_alumno").insert({ ...fila, alumno_id: alumnoId, es_principal: true });
  return error ? ERROR_GENERICO : null;
}

export async function crearAlumno(_: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const datos = leerFormulario(formData);
  if (!datos.ok) return datos.estado;
  // Se comprueba antes de crear al alumno, para no dejarlo a medias.
  if (datos.objetivo.objetivo_fecha_meta && datos.objetivo.objetivo_fecha_meta < hoyBogota()) {
    return { errores: { objetivo_fecha_meta: ["La fecha meta no puede estar en el pasado"] }, valores: valoresDe(formData) };
  }

  const { supabase, organizacionId } = await obtenerContexto();
  const { data, error } = await supabase
    .from("alumnos")
    .insert({ ...datos.alumno, organizacion_id: organizacionId })
    .select("id")
    .single();
  if (error) return { error: ERROR_GENERICO, valores: valoresDe(formData) };

  // El alumno ya existe: si falla el objetivo, se puede completar desde "Editar".
  await guardarObjetivoPrincipal(supabase, data.id, datos.objetivo);
  redirect(`/alumnos/${data.id}`);
}

export async function actualizarAlumno(
  alumnoId: string,
  _: EstadoFormulario,
  formData: FormData,
): Promise<EstadoFormulario> {
  const datos = leerFormulario(formData);
  if (!datos.ok) return datos.estado;

  const { supabase } = await obtenerContexto();
  const { error } = await supabase.from("alumnos").update(datos.alumno).eq("id", alumnoId);
  if (error) return { error: ERROR_GENERICO, valores: valoresDe(formData) };

  const errorObjetivo = await guardarObjetivoPrincipal(supabase, alumnoId, datos.objetivo);
  if (errorObjetivo) {
    return errorObjetivo === ERROR_GENERICO
      ? { error: ERROR_GENERICO, valores: valoresDe(formData) }
      : { errores: { objetivo_fecha_meta: [errorObjetivo] }, valores: valoresDe(formData) };
  }

  redirect(`/alumnos/${alumnoId}`);
}

const ESTADOS_ALUMNO = ["activo", "inactivo", "archivado"] as const;

export async function cambiarEstadoAlumno(alumnoId: string, estado: (typeof ESTADOS_ALUMNO)[number]): Promise<{ error?: string }> {
  if (!esId(alumnoId) || !ESTADOS_ALUMNO.includes(estado)) return { error: "Cambio de estado no válido." };
  const { supabase } = await obtenerContexto();
  const { data, error } = await supabase.from("alumnos").update({ estado }).eq("id", alumnoId).select("id");
  // Sin filas: no existe o no hay permiso. Se avisa en lugar de fingir que se guardó.
  if (error || !data?.length) return { error: "No se pudo cambiar el estado del alumno. Inténtalo de nuevo." };
  refresh();
  return {};
}

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

/**
 * Elimina para siempre a un alumno archivado, con su ficha de ingreso, sus planes, mediciones, notas y fotos.
 * Solo propietario o admin (RLS alumnos_eliminar). Si tiene sesiones o citas no se borra: son historial del
 * espacio (y la base las protege con `on delete restrict`), así que se le dice que lo deje archivado.
 */
export async function eliminarAlumno(alumnoId: string): Promise<{ error?: string }> {
  if (!esId(alumnoId)) return { error: "Alumno no válido." };
  const { supabase, usuarioId, organizacionId } = await obtenerContexto();
  const [{ data: membresia }, { data: alumno }, sesiones, citas] = await Promise.all([
    supabase.from("miembros_organizacion").select("rol").eq("organizacion_id", organizacionId).eq("usuario_id", usuarioId).maybeSingle(),
    supabase.from("alumnos").select("nombres, estado").eq("id", alumnoId).maybeSingle(),
    supabase.from("sesiones").select("id", { count: "exact", head: true }).eq("alumno_id", alumnoId),
    supabase.from("citas").select("id", { count: "exact", head: true }).eq("alumno_id", alumnoId),
  ]);
  if (membresia?.rol !== "propietario" && membresia?.rol !== "admin") {
    return { error: "Solo el propietario o un administrador puede eliminar alumnos." };
  }
  if (!alumno) return { error: "No se encontró el alumno." };
  if (alumno.estado !== "archivado") return { error: "Archívalo primero: solo se eliminan alumnos archivados." };
  if (sesiones.error || citas.error) return { error: "No se pudo comprobar su historial. Inténtalo de nuevo." };

  const historial = [
    sesiones.count ? plural(sesiones.count, "sesión registrada", "sesiones registradas") : null,
    citas.count ? plural(citas.count, "cita", "citas") : null,
  ].filter(Boolean);
  if (historial.length) {
    return {
      error: `No se puede eliminar a ${alumno.nombres}: tiene ${historial.join(" y ")}. Déjalo archivado para conservar ese historial.`,
    };
  }

  // Las rutas de las fotos se leen antes: al borrar el alumno se van sus filas (cascade), no los archivos.
  const { data: fotos } = await supabase.from("fotos_progreso").select("ruta_storage").eq("alumno_id", alumnoId);
  // Sus planes son solo suyos y la base no deja borrar al alumno mientras existan.
  const { error: errorPlanes } = await supabase.from("planes").delete().eq("alumno_id", alumnoId);
  if (errorPlanes) return { error: "No se pudo eliminar al alumno. Inténtalo de nuevo." };

  const { data, error } = await supabase.from("alumnos").delete().eq("id", alumnoId).select("id");
  if (error?.code === "23503") {
    return { error: `No se puede eliminar a ${alumno.nombres}: todavía tiene registros asociados. Déjalo archivado.` };
  }
  if (error || !data?.length) return { error: "No se pudo eliminar al alumno. Inténtalo de nuevo." };

  const rutas = (fotos ?? []).map((f) => f.ruta_storage).filter(Boolean);
  if (rutas.length) await supabase.storage.from("fotos-progreso").remove(rutas);
  redirect("/alumnos?estado=archivado");
}

export async function agregarNota(alumnoId: string, _: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const contenido = String(formData.get("contenido") ?? "").trim();
  if (!contenido) return { errores: { contenido: ["Escribe la nota"] } };

  const { supabase, usuarioId } = await obtenerContexto();
  const { error } = await supabase
    .from("notas_alumno")
    .insert({ alumno_id: alumnoId, autor_id: usuarioId, contenido });
  if (error) return { error: ERROR_GENERICO, valores: { contenido } };

  refresh();
  return { ok: true };
}

export async function registrarMedicion(
  alumnoId: string,
  _: EstadoFormulario,
  formData: FormData,
): Promise<EstadoFormulario> {
  const datos = esquemaMedicion.safeParse(Object.fromEntries(formData));
  if (!datos.success) {
    return { errores: z.flattenError(datos.error).fieldErrors, valores: valoresDe(formData) };
  }

  const { supabase, usuarioId } = await obtenerContexto();
  const { medido_en, ...medidas } = datos.data;
  const { error } = await supabase.from("mediciones").insert({
    ...medidas,
    alumno_id: alumnoId,
    registrado_por: usuarioId,
    // La fecha del formulario es de calendario: se guarda al mediodía de Bogotá.
    medido_en: `${medido_en}T12:00:00-05:00`,
  });
  if (error) return { error: ERROR_GENERICO, valores: valoresDe(formData) };

  refresh();
  return { ok: true };
}

/** Teléfono o correo del alumno, solo cuando el entrenador pide verlo (no viaja con la página). */
export async function verContacto(alumnoId: string, campo: "telefono" | "correo"): Promise<string | null> {
  if (!/^[0-9a-f-]{36}$/i.test(alumnoId) || (campo !== "telefono" && campo !== "correo")) return null;
  const { supabase } = await obtenerContexto();
  const { data } = await supabase.from("alumnos").select("telefono, correo").eq("id", alumnoId).maybeSingle();
  return data?.[campo] ?? null;
}

// ---------- Lesiones y condiciones ----------

/** Traduce los errores conocidos de la tabla a lenguaje del entrenador. */
function errorCondicion(codigo: string | undefined, formData: FormData): EstadoFormulario {
  if (codigo === "23514") {
    return { errores: { fecha_inicio: ["No puede ser posterior a la fecha en que se resolvió"] }, valores: valoresDe(formData) };
  }
  if (codigo === "23503") return { errores: { zona: ["Esa zona ya no existe: elige otra"] }, valores: valoresDe(formData) };
  return { error: ERROR_GENERICO, valores: valoresDe(formData) };
}

function leerCondicion(formData: FormData) {
  const datos = esquemaCondicion.safeParse(Object.fromEntries(formData));
  if (!datos.success) return { ok: false as const, estado: { errores: z.flattenError(datos.error).fieldErrors, valores: valoresDe(formData) } };
  if (datos.data.fecha_inicio && datos.data.fecha_inicio > hoyBogota()) {
    return { ok: false as const, estado: { errores: { fecha_inicio: ["No puede ser una fecha futura"] }, valores: valoresDe(formData) } };
  }
  return { ok: true as const, datos: datos.data };
}

export async function crearCondicion(alumnoId: string, _: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  if (!esId(alumnoId)) return { error: ERROR_GENERICO };
  const lectura = leerCondicion(formData);
  if (!lectura.ok) return lectura.estado;

  const { supabase } = await obtenerContexto();
  // La RLS (acceso_alumno) rechaza el alta si el alumno no es de tu espacio.
  const { error } = await supabase.from("condiciones_alumno").insert({ ...lectura.datos, alumno_id: alumnoId });
  if (error) return errorCondicion(error.code, formData);

  refresh();
  return { ok: true };
}

export async function actualizarCondicion(
  alumnoId: string,
  condicionId: string,
  _: EstadoFormulario,
  formData: FormData,
): Promise<EstadoFormulario> {
  if (!esId(alumnoId) || !esId(condicionId)) return { error: ERROR_GENERICO };
  const lectura = leerCondicion(formData);
  if (!lectura.ok) return lectura.estado;

  const { supabase } = await obtenerContexto();
  const { data, error } = await supabase
    .from("condiciones_alumno")
    .update(lectura.datos)
    .eq("id", condicionId)
    .eq("alumno_id", alumnoId)
    .select("id");
  if (error) return errorCondicion(error.code, formData);
  if (!data?.length) return { error: "No encontramos esa condición. Recarga la página.", valores: valoresDe(formData) };

  refresh();
  return { ok: true };
}

/** Dar de alta (resuelta) o reabrir. Se prefiere a borrar: el historial de lesiones importa. */
export async function cambiarEstadoCondicion(
  alumnoId: string,
  condicionId: string,
  estado: "activo" | "resuelto",
): Promise<{ error?: string }> {
  if (!esId(alumnoId) || !esId(condicionId) || (estado !== "activo" && estado !== "resuelto")) {
    return { error: "Cambio no válido." };
  }
  const { supabase } = await obtenerContexto();
  const { data, error } = await supabase
    .from("condiciones_alumno")
    .update({ estado, fecha_resolucion: estado === "resuelto" ? hoyBogota() : null })
    .eq("id", condicionId)
    .eq("alumno_id", alumnoId)
    .select("id");
  if (error?.code === "23514") return { error: "Empezó después de hoy: corrige su fecha de inicio antes de darla de alta." };
  if (error || !data?.length) return { error: "No se pudo cambiar la condición. Inténtalo de nuevo." };
  refresh();
  return {};
}

/** Solo para registros hechos por error; lo normal es marcarla como resuelta. */
export async function borrarCondicion(alumnoId: string, condicionId: string): Promise<{ error?: string }> {
  if (!esId(alumnoId) || !esId(condicionId)) return { error: "No se pudo borrar." };
  const { supabase, usuarioId, organizacionId } = await obtenerContexto();
  // Solo propietario/admin borran historial de salud (la política `condiciones_eliminar` lo exige en la base).
  const { data: membresia } = await supabase
    .from("miembros_organizacion")
    .select("rol")
    .eq("organizacion_id", organizacionId)
    .eq("usuario_id", usuarioId)
    .maybeSingle();
  if (membresia?.rol !== "propietario" && membresia?.rol !== "admin") {
    return { error: "Solo el propietario o un administrador puede borrar una condición. Puedes darla de alta." };
  }
  const { data, error } = await supabase
    .from("condiciones_alumno")
    .delete()
    .eq("id", condicionId)
    .eq("alumno_id", alumnoId)
    .select("id");
  if (error || !data?.length) return { error: "No se pudo borrar la condición. Inténtalo de nuevo." };
  refresh();
  return {};
}

/** Genera el enlace para que el alumno vea su plan en la app. El token solo se ve esta vez. */
export async function crearEnlaceAccesoAlumno(alumnoId: string): Promise<{ enlace?: string; error?: string }> {
  if (!esId(alumnoId)) return { error: "Alumno no válido." };
  const { supabase } = await obtenerContexto();
  const { data, error } = await supabase.rpc("crear_enlace_acceso_alumno", { p_alumno_id: alumnoId });
  if (error || !data) {
    return { error: error?.code === "P0002" ? error.message : "No se pudo generar el enlace. Inténtalo de nuevo." };
  }
  refresh();
  return { enlace: `${URL_SITIO}/alumno/acceso/${data}` };
}

/** Desconecta la cuenta del alumno: deja de ver su plan. Para volver, necesita un enlace nuevo. */
export async function desconectarCuentaAlumno(alumnoId: string): Promise<{ error?: string } | void> {
  if (!esId(alumnoId)) return { error: "Alumno no válido." };
  const { supabase } = await obtenerContexto();
  const { error } = await supabase.from("alumnos").update({ usuario_id: null }).eq("id", alumnoId);
  if (error) return { error: ERROR_GENERICO };
  refresh();
}

// ---------- Ficha de ingreso ----------

/**
 * Genera el enlace de la ficha de ingreso (cuestionario de salud y autorizaciones) para mandárselo al
 * alumno. Anula el anterior si seguía pendiente. El token solo existe en esta respuesta.
 */
export async function crearEnlaceIngreso(alumnoId: string): Promise<{ enlace?: string; error?: string }> {
  if (!esId(alumnoId)) return { error: "Alumno no válido." };
  const { supabase } = await obtenerContexto();
  const { data, error } = await supabase.rpc("crear_enlace_ingreso", { p_alumno_id: alumnoId });
  if (error || !data) {
    return { error: error?.code === "P0002" ? error.message : "No se pudo generar el enlace. Inténtalo de nuevo." };
  }
  refresh();
  return { enlace: `${URL_SITIO}/ingreso/${data}` };
}
