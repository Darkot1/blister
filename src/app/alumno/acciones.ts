"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { headers } from "next/headers";
import { z } from "zod";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { esTokenAcceso } from "@/lib/alumno/plan-hoy";
import type { EstadoFormulario } from "@/lib/validaciones/alumno";

async function origen() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const protocolo = h.get("x-forwarded-proto") ?? (host?.startsWith("localhost") ? "http" : "https");
  return `${protocolo}://${host}`;
}

const CORREO_SIN_CUENTA = new Set(["otp_disabled", "signup_disabled", "user_not_found"]);

const esquema = z.object({
  correo: z.email("Escribe un correo válido").trim().toLowerCase(),
  nombres: z.string().trim().max(80, "Usa menos de 80 caracteres").optional(),
});

/**
 * Manda al correo un enlace para entrar, sin contraseña.
 * Con token (viene del enlace del entrenador): crea la cuenta si no existe, marcada como alumno,
 * y al volver lleva a conectar la cuenta. Sin token: solo entra a una cuenta que ya existe.
 * Responde lo mismo exista o no la cuenta, para no revelar qué correos están registrados.
 */
export async function pedirEnlaceAlumno(_: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const token = formData.get("token");
  const conToken = esTokenAcceso(token);
  const datos = esquema.safeParse({
    correo: formData.get("correo"),
    nombres: conToken ? formData.get("nombres") ?? undefined : undefined,
  });
  const valores = { correo: String(formData.get("correo") ?? ""), nombres: String(formData.get("nombres") ?? "") };
  if (!datos.success) return { errores: z.flattenError(datos.error).fieldErrors, valores };
  if (conToken && !datos.data.nombres) return { errores: { nombres: ["Escribe tu nombre"] }, valores };

  const siguiente = conToken ? `/alumno/acceso/${token}` : "/alumno";
  const supabase = await crearClienteServidor();
  const { error } = await supabase.auth.signInWithOtp({
    email: datos.data.correo,
    options: {
      shouldCreateUser: conToken,
      data: conToken ? { nombres: datos.data.nombres, rol: "alumno" } : undefined,
      emailRedirectTo: `${await origen()}/auth/confirmar?siguiente=${encodeURIComponent(siguiente)}`,
    },
  });
  if (error?.code === "over_email_send_rate_limit" || error?.code === "over_request_rate_limit") {
    return { error: "Se enviaron demasiados correos. Espera unos minutos e inténtalo de nuevo.", valores };
  }
  // Sin token no se crean cuentas: si el correo no existe, Supabase lo rechaza con uno de estos códigos.
  // Se responde como si se hubiera enviado, para no revelar qué correos están registrados.
  if (error && !(!conToken && error.code && CORREO_SIN_CUENTA.has(error.code))) {
    return { error: "No se pudo enviar el correo. Inténtalo de nuevo en un momento.", valores };
  }
  return { ok: true, valores };
}

const esquemaCodigo = z.object({
  correo: z.email("Escribe un correo válido").trim().toLowerCase(),
  codigo: z.string().trim().regex(/^\d{6,10}$/, "Escribe el código de números que llegó en el correo"),
});

/**
 * Entra con el código que trae el mismo correo del enlace. Sirve cuando el enlace se abre en otro
 * navegador (por ejemplo, el de la app de correo): el código se escribe aquí y la sesión queda en este.
 */
export async function entrarConCodigo(_: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const token = formData.get("token");
  const valores = { correo: String(formData.get("correo") ?? ""), codigo: String(formData.get("codigo") ?? "") };
  const datos = esquemaCodigo.safeParse({ correo: formData.get("correo"), codigo: formData.get("codigo") });
  if (!datos.success) return { errores: z.flattenError(datos.error).fieldErrors, valores };

  const supabase = await crearClienteServidor();
  const { error } = await supabase.auth.verifyOtp({ email: datos.data.correo, token: datos.data.codigo, type: "email" });
  if (error) {
    if (error.code === "over_request_rate_limit") return { error: "Hiciste muchos intentos. Espera unos minutos.", valores };
    return { errores: { codigo: ["El código no es correcto o ya venció. Pide otro correo si hace falta."] }, valores };
  }
  redirect(esTokenAcceso(token) ? `/alumno/acceso/${token}` : "/alumno");
}

/** Con la sesión abierta, conecta la cuenta con el alumno del enlace. */
export async function conectarAlumno(token: string): Promise<{ error?: string } | void> {
  if (!esTokenAcceso(token)) return { error: "Este enlace no es válido." };
  const supabase = await crearClienteServidor();
  const { error } = await supabase.rpc("vincular_alumno", { p_token: token });
  if (error) {
    // Los mensajes de P0001, P0002 y 23505 ya están escritos para quien abrió el enlace.
    const legible = error.code === "P0001" || error.code === "P0002" || error.code === "23505";
    return { error: legible ? error.message : "No se pudo conectar tu cuenta. Inténtalo de nuevo." };
  }
  redirect("/alumno");
}

/** Cierra la sesión. Desde un enlace de acceso (token), vuelve a ese enlace para entrar con otra cuenta. */
export async function salirAlumno(token?: unknown) {
  const supabase = await crearClienteServidor();
  await supabase.auth.signOut();
  redirect(esTokenAcceso(token) ? `/alumno/acceso/${token}` : "/alumno/ingresar");
}

const esUuid = (valor: unknown): valor is string => typeof valor === "string" && /^[0-9a-f-]{36}$/i.test(valor);

/**
 * "¿Cuántas más podías?" → esfuerzo de la serie (1 a 10, 10 = al fallo). "4" significa 4 o más.
 * Vacío → null; otra cosa → NaN (para avisar).
 */
function esfuerzoDe(valor: FormDataEntryValue | null) {
  const texto = typeof valor === "string" ? valor.trim() : "";
  if (!texto) return null;
  return /^[0-4]$/.test(texto) ? 10 - Number(texto) : Number.NaN;
}

/** "62,5" o "62.5" → 62.5; vacío → null; lo que no es número → NaN (para avisar). */
function numeroDe(valor: FormDataEntryValue | null) {
  const texto = String(valor ?? "").trim().replace(",", ".");
  if (!texto) return null;
  return /^\d+(\.\d+)?$/.test(texto) ? Number(texto) : Number.NaN;
}

/** Empieza (o retoma) el entreno de hoy y lleva a registrarlo. */
export async function empezarMiEntreno(alumnoId: string): Promise<{ error?: string } | void> {
  if (!esUuid(alumnoId)) return { error: "No se pudo empezar el entreno." };
  const supabase = await crearClienteServidor();
  const { data, error } = await supabase.rpc("empezar_mi_entreno", { p_alumno_id: alumnoId });
  if (error || !data) {
    // P0001: mensajes escritos para el alumno (sin plan, sin días, ya registrado por el entrenador).
    return { error: error?.code === "P0001" ? error.message : "No se pudo empezar el entreno. Inténtalo de nuevo." };
  }
  redirect(`/alumno/entreno/${data}`);
}

/** Guarda las series del entreno; con el botón "Terminar", además lo cierra. */
export async function guardarMiEntreno(sesionId: string, _: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  // Si algo falla, el formulario vuelve con lo que escribió (React lo limpia al terminar la acción).
  const valores = Object.fromEntries(
    [...formData.entries()].flatMap(([k, v]) => (typeof v === "string" && k !== "serie" && !k.startsWith("$") ? [[k, v]] : [])),
  );
  if (!esUuid(sesionId)) return { error: "No se pudo guardar.", valores };
  const ids = formData.getAll("serie").filter(esUuid);
  const series = ids.map((id) => ({
    id,
    peso: numeroDe(formData.get(`peso-${id}`)),
    repeticiones: numeroDe(formData.get(`reps-${id}`)),
    completada: formData.get(`hecha-${id}`) === "on",
    rpe: esfuerzoDe(formData.get(`mas-${id}`)),
  }));
  const malas = series.some(
    (s) =>
      Number.isNaN(s.peso) ||
      Number.isNaN(s.repeticiones) ||
      Number.isNaN(s.rpe) ||
      (s.repeticiones !== null && !Number.isInteger(s.repeticiones)),
  );
  if (malas) return { error: "Revisa los números: el peso puede llevar decimales y las repeticiones van sin ellos.", valores };

  const rpe = numeroDe(formData.get("rpe"));
  if (Number.isNaN(rpe) || (rpe !== null && rpe > 10)) return { error: "El esfuerzo va de 0 a 10.", valores };
  const comentario = String(formData.get("comentario") ?? "").trim();
  if (comentario.length > 1000) return { error: "El comentario es muy largo: usa menos de 1000 caracteres.", valores };
  const terminar = formData.get("terminar") === "1";

  const supabase = await crearClienteServidor();
  const { error } = await supabase.rpc("guardar_mi_entreno", {
    p_sesion_id: sesionId,
    p_series: series,
    p_terminar: terminar,
    p_rpe: rpe,
    p_comentario: comentario || null,
  });
  if (error) {
    return { error: error.code === "P0001" || error.code === "22023" ? error.message : "No se pudo guardar. Inténtalo de nuevo.", valores };
  }
  if (terminar) redirect("/alumno?entreno=listo");
  refresh();
  return { ok: true };
}

/** Cambia un ejercicio del entreno en curso por uno equivalente (o lo devuelve al del plan). */
export async function cambiarMiEjercicio(sesionEjercicioId: string, ejercicioId: string): Promise<{ error?: string }> {
  if (!esUuid(sesionEjercicioId) || !esUuid(ejercicioId)) return { error: "No se pudo cambiar el ejercicio." };
  const supabase = await crearClienteServidor();
  const { error } = await supabase.rpc("cambiar_mi_ejercicio", { p_sesion_ejercicio_id: sesionEjercicioId, p_ejercicio_id: ejercicioId });
  if (error) {
    // P0001: mensajes escritos para el alumno (entreno cerrado, series marcadas, no es equivalente).
    return { error: error.code === "P0001" ? error.message : "No se pudo cambiar el ejercicio. Inténtalo de nuevo." };
  }
  refresh();
  return {};
}

const esquemaRevision = z.object({
  sueno: z.coerce.number().int().min(1, "Elige del 1 al 5").max(5, "Elige del 1 al 5"),
  alimentacion: z.coerce.number().int().min(1, "Elige del 1 al 5").max(5, "Elige del 1 al 5"),
  energia: z.coerce.number().int().min(1, "Elige del 1 al 5").max(5, "Elige del 1 al 5"),
  comentario: z.string().trim().max(1000, "Usa menos de 1000 caracteres"),
});

/** Envía (o corrige) la revisión de esta semana. */
export async function guardarMiRevision(alumnoId: string, _: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const valores = Object.fromEntries(["sueno", "alimentacion", "energia", "peso", "comentario"].map((k) => [k, String(formData.get(k) ?? "")]));
  if (!esUuid(alumnoId)) return { error: "No se pudo enviar.", valores };
  const datos = esquemaRevision.safeParse({
    sueno: formData.get("sueno") ?? 0,
    alimentacion: formData.get("alimentacion") ?? 0,
    energia: formData.get("energia") ?? 0,
    comentario: formData.get("comentario") ?? "",
  });
  const peso = numeroDe(formData.get("peso"));
  const errores = datos.success ? {} : z.flattenError(datos.error).fieldErrors;
  const pesoMalo = Number.isNaN(peso) || (peso !== null && (peso < 20 || peso > 400));
  if (!datos.success || pesoMalo) {
    return { errores: { ...errores, ...(pesoMalo ? { peso: ["Escribe tu peso en kilos, por ejemplo 72,5"] } : {}) }, valores };
  }

  const supabase = await crearClienteServidor();
  const { error } = await supabase.rpc("guardar_mi_revision", {
    p_alumno_id: alumnoId,
    p_sueno: datos.data.sueno,
    p_alimentacion: datos.data.alimentacion,
    p_energia: datos.data.energia,
    p_peso_kg: peso,
    p_comentario: datos.data.comentario || null,
  });
  if (error) return { error: error.code === "22023" ? error.message : "No se pudo enviar. Inténtalo de nuevo.", valores };
  redirect("/alumno?revision=lista");
}
