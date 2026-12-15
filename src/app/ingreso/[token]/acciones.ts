"use server";

import { createHmac } from "node:crypto";
import { headers } from "next/headers";
import { z } from "zod";
import { PREGUNTAS_SALUD, VERSION_CUESTIONARIO } from "@/lib/ingreso/cuestionario";
import { VERSION_TEXTOS } from "@/lib/ingreso/textos";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { esTokenIngreso, esquemaIngreso } from "@/lib/validaciones/ingreso";

export type EstadoIngreso = {
  enviada?: boolean;
  error?: string;
  errores?: Record<string, string[] | undefined>;
  valores?: Record<string, string>;
};

/** Mensajes que la RPC lanza a propósito para quien llena la ficha (validación, ya enviada, enlace vencido). */
const CODIGOS_CON_MENSAJE = new Set(["22023", "54000", "P0002"]);

/** Huella de la conexión (HMAC de la IP con el secreto del servidor): queda en la constancia sin guardar la IP. */
async function origen(secreto: string) {
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "";
  return ip ? createHmac("sha256", secreto).update(ip).digest("hex") : "";
}

/** Ficha de /ingreso/<token>: sin sesión, todo pasa por completar_ingreso_web con el secreto del servidor. */
export async function enviarIngreso(token: string, _: EstadoIngreso, formData: FormData): Promise<EstadoIngreso> {
  const valores = Object.fromEntries([...formData].filter(([, v]) => typeof v === "string")) as Record<string, string>;
  if (!esTokenIngreso(token)) return { error: "Este enlace no existe. Pide uno nuevo a tu entrenador.", valores };

  const datos = esquemaIngreso.safeParse({
    detalle: "",
    fecha_nacimiento: "",
    acudiente_nombre: "",
    acudiente_parentesco: "",
    acepta_fotos: "",
    ...valores,
  });
  if (!datos.success) return { errores: z.flattenError(datos.error).fieldErrors, valores };

  const secreto = process.env.FORMULARIO_SECRETO;
  if (!secreto) return { error: "No se pudo enviar. Inténtalo de nuevo en un momento.", valores };

  const d = datos.data as Record<string, string>;
  const respuestas = Object.fromEntries(PREGUNTAS_SALUD.map((p) => [p.id, d[p.id] === "si"]));

  const supabase = await crearClienteServidor();
  const { error } = await supabase.rpc("completar_ingreso_web", {
    p_secreto: secreto,
    p_origen: await origen(secreto),
    p_token: token,
    p_version_cuestionario: VERSION_CUESTIONARIO,
    p_respuestas: respuestas,
    p_detalle: datos.data.detalle,
    p_version_textos: VERSION_TEXTOS,
    p_acepta_datos_salud: true,
    p_acepta_riesgos: true,
    p_acepta_fotos: datos.data.acepta_fotos === "si",
    p_fecha_nacimiento: datos.data.fecha_nacimiento || null,
    p_acudiente_nombre: datos.data.acudiente_nombre,
    p_acudiente_parentesco: datos.data.acudiente_parentesco,
  });
  if (error) {
    return { error: CODIGOS_CON_MENSAJE.has(error.code) ? error.message : "No se pudo enviar. Inténtalo de nuevo en un momento.", valores };
  }
  return { enviada: true };
}
