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

const BUCKET_FOTOS = "fotos-progreso";
const ERRORES_ELIMINAR = new Set(["P0001", "P0002", "42501"]);
const mensajeEliminar = (error: { code?: string; message: string }) =>
  error.code && ERRORES_ELIMINAR.has(error.code) ? error.message : "No se pudo eliminar al alumno. Inténtalo de nuevo.";

/** Archivos en la carpeta de fotos del alumno (fotos-progreso/{espacio}/{alumno}/). null si no se pudo listar. */
async function fotosEnCarpeta(supabase: Supabase, carpeta: string): Promise<string[] | null> {
  const rutas: string[] = [];
  for (let desde = 0; ; desde += 100) {
    const { data, error } = await supabase.storage.from(BUCKET_FOTOS).list(carpeta, { limit: 100, offset: desde });
    if (error) return null;
    for (const archivo of data ?? []) if (archivo.id) rutas.push(`${carpeta}/${archivo.name}`);
    if (!data || data.length < 100) return rutas;
  }
}

/**
 * Elimina para siempre a un alumno archivado, con su ficha de ingreso, sus planes, mediciones, notas y fotos.
 * La base (`eliminar_alumno`) decide quién puede y cuándo: propietario o admin, alumno archivado y sin sesiones
 * ni citas, que son historial del espacio. Va en tres pasos para que un fallo no deje cosas a medias:
 *   1. Comprueba sin borrar.
 *   2. Borra sus fotos del almacenamiento; si falla, para ahí y el alumno sigue intacto.
 *   3. Borra al alumno y sus planes en una transacción que bloquea su fila y repite las comprobaciones.
 */
export async function eliminarAlumno(alumnoId: string): Promise<{ error?: string }> {
  if (!esId(alumnoId)) return { error: "Alumno no válido." };
  const { supabase } = await obtenerContexto();

  const comprobacion = await supabase.rpc("eliminar_alumno", { p_alumno_id: alumnoId, p_solo_comprobar: true });
  if (comprobacion.error) return { error: mensajeEliminar(comprobacion.error) };
  const { organizacion_id, rutas } = comprobacion.data;

  // La carpeta también tiene fotos que pudieron quedar sin fila (por ejemplo, una subida que no terminó).
  const enCarpeta = await fotosEnCarpeta(supabase, `${organizacion_id}/${alumnoId}`);
  if (!enCarpeta) return { error: "No se pudieron borrar sus fotos, así que no se eliminó. Inténtalo de nuevo." };
  const todas = [...new Set([...rutas, ...enCarpeta])];
  for (let i = 0; i < todas.length; i += 100) {
    const { error } = await supabase.storage.from(BUCKET_FOTOS).remove(todas.slice(i, i + 100));
    if (error) return { error: "No se pudieron borrar sus fotos, así que no se eliminó. Inténtalo de nuevo." };
  }

  const { error } = await supabase.rpc("eliminar_alumno", { p_alumno_id: alumnoId });
  if (error) return { error: mensajeEliminar(error) };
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

/**
 * Pasa al plan el peso que sugiere «Siguiente carga». Solo cambia el peso de ese ejercicio del plan
 * (la RLS deja tocar solo planes del propio espacio); el entrenador puede volver a editarlo cuando quiera.
 */
export async function usarCargaSugerida(alumnoId: string, planEjercicioId: string, peso: number): Promise<{ error?: string } | void> {
  if (!esId(alumnoId) || !esId(planEjercicioId)) return { error: "Ejercicio no válido." };
  if (!Number.isFinite(peso) || peso <= 0 || peso > 2000) return { error: "Peso no válido." };
  const { supabase } = await obtenerContexto();
  const { data, error } = await supabase
    .from("plan_ejercicios")
    .update({ peso: Math.round(peso * 100) / 100 })
    .eq("id", planEjercicioId)
    .select("id");
  if (error || !data?.length) return { error: ERROR_GENERICO };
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

/** La foto de perfil del alumno vive junto a sus fotos de progreso: al eliminarlo se borra con la carpeta. */
const NOMBRE_FOTO_ALUMNO = /^perfil-[0-9a-f-]{36}\.webp$/;

async function carpetaAlumno(supabase: Supabase, alumnoId: string): Promise<string | null> {
  if (!esId(alumnoId)) return null;
  const { data } = await supabase.from("alumnos").select("organizacion_id").eq("id", alumnoId).maybeSingle();
  return data ? `${data.organizacion_id}/${alumnoId}` : null;
}

/** Borra las fotos de perfil viejas del alumno (las que se cambiaron o quitaron); las de progreso no se tocan. */
async function limpiarFotosAlumno(supabase: Supabase, carpeta: string, conservar: string | null) {
  const { data } = await supabase.storage.from(BUCKET_FOTOS).list(carpeta, { limit: 100, search: "perfil-" });
  const sobrantes = (data ?? [])
    .filter((a) => NOMBRE_FOTO_ALUMNO.test(a.name))
    .map((a) => `${carpeta}/${a.name}`)
    .filter((ruta) => ruta !== conservar);
  if (sobrantes.length) await supabase.storage.from(BUCKET_FOTOS).remove(sobrantes);
}

/** Enlace firmado para subir la foto de perfil del alumno directo a Storage. La ruta la decide el servidor. */
export async function enlaceSubidaFotoAlumno(alumnoId: string): Promise<{ ruta: string; url: string } | { error: string }> {
  const { supabase } = await obtenerContexto();
  const carpeta = await carpetaAlumno(supabase, alumnoId);
  if (!carpeta) return { error: "Alumno no válido." };
  const ruta = `${carpeta}/perfil-${crypto.randomUUID()}.webp`;
  const { data, error } = await supabase.storage.from(BUCKET_FOTOS).createSignedUploadUrl(ruta);
  if (error || !data) return { error: "No se pudo preparar la subida de la foto. Inténtalo de nuevo." };
  return { ruta, url: data.signedUrl };
}

/** Deja la foto ya subida como foto de perfil del alumno (`alumnos.foto_url` guarda la ruta privada). */
export async function guardarFotoAlumno(alumnoId: string, ruta: string): Promise<{ error?: string }> {
  const { supabase } = await obtenerContexto();
  const carpeta = await carpetaAlumno(supabase, alumnoId);
  const nombre = ruta.slice((carpeta?.length ?? 0) + 1);
  if (!carpeta || !ruta.startsWith(`${carpeta}/`) || !NOMBRE_FOTO_ALUMNO.test(nombre)) return { error: "La foto no es de este alumno." };
  const { data: subida } = await supabase.storage.from(BUCKET_FOTOS).list(carpeta, { limit: 1, search: nombre });
  if (!subida?.some((a) => a.name === nombre)) return { error: "La foto no terminó de subir. Inténtalo de nuevo." };

  const { data, error } = await supabase.from("alumnos").update({ foto_url: ruta }).eq("id", alumnoId).select("id");
  if (error || !data?.length) return { error: "No se pudo guardar la foto. Inténtalo de nuevo." };
  await limpiarFotosAlumno(supabase, carpeta, ruta);
  refresh();
  return {};
}

export async function quitarFotoAlumno(alumnoId: string): Promise<{ error?: string }> {
  const { supabase } = await obtenerContexto();
  const carpeta = await carpetaAlumno(supabase, alumnoId);
  if (!carpeta) return { error: "Alumno no válido." };
  const { data, error } = await supabase.from("alumnos").update({ foto_url: null }).eq("id", alumnoId).select("id");
  if (error || !data?.length) return { error: "No se pudo quitar la foto. Inténtalo de nuevo." };
  await limpiarFotosAlumno(supabase, carpeta, null);
  refresh();
  return {};
}
