"use server";

import { redirect } from "next/navigation";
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

/** Con la sesión abierta, conecta la cuenta con el alumno del enlace. */
export async function conectarAlumno(token: string): Promise<{ error?: string } | void> {
  if (!esTokenAcceso(token)) return { error: "Este enlace no es válido." };
  const supabase = await crearClienteServidor();
  const { error } = await supabase.rpc("vincular_alumno", { p_token: token });
  if (error) {
    // Los mensajes de P0002 y 23505 ya están escritos para el alumno.
    return { error: error.code === "P0002" || error.code === "23505" ? error.message : "No se pudo conectar tu cuenta. Inténtalo de nuevo." };
  }
  redirect("/alumno");
}

/** Cierra la sesión. Desde un enlace de acceso (token), vuelve a ese enlace para entrar con otra cuenta. */
export async function salirAlumno(token?: unknown) {
  const supabase = await crearClienteServidor();
  await supabase.auth.signOut();
  redirect(esTokenAcceso(token) ? `/alumno/acceso/${token}` : "/alumno/ingresar");
}
