"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { esAcento } from "@/lib/acentos";
import { obtenerContexto } from "@/lib/sesion";
import { desconectarGoogle } from "@/lib/google/calendario";
import { botTelegram } from "@/lib/telegram/config";
import { BUCKET_PAGINAS } from "@/lib/pagina-publica/contenido";
import { esquemaContenido, type EntradaContenido } from "@/lib/pagina-publica/validacion";

type Supabase = Awaited<ReturnType<typeof obtenerContexto>>["supabase"];

/**
 * Guarda el color de señal en la cuenta, para que lo siga en todos sus dispositivos.
 * Solo su propia fila (RLS perfiles_editar_propio); el `check` de la tabla vuelve a validar el nombre.
 */
export async function guardarAcento(acento: string): Promise<{ error?: string }> {
  if (!esAcento(acento)) return { error: "Color no válido." };
  const { supabase, usuarioId } = await obtenerContexto();
  const { data, error } = await supabase.from("perfiles").update({ acento }).eq("id", usuarioId).select("id");
  if (error || !data?.length) return { error: "No se pudo guardar el color en tu cuenta. Se usará solo en este dispositivo." };
  return {};
}

export type EstadoNombreEspacio = { ok?: boolean; error?: string; errores?: { nombre?: string[] }; valores?: { nombre: string } };

const esquemaNombreEspacio = z.string().trim().min(2, "Escribe al menos 2 caracteres.").max(80, "Máximo 80 caracteres.");

/**
 * Nombre del espacio (el gimnasio, estudio o marca del entrenador). Lo ve el alumno en su ficha de ingreso,
 * donde autoriza a ese nombre a tratar sus datos, y en su app. Solo propietario o admin (RLS organizaciones_editar).
 */
export async function guardarNombreEspacio(_: EstadoNombreEspacio, formData: FormData): Promise<EstadoNombreEspacio> {
  const valores = { nombre: String(formData.get("nombre") ?? "") };
  const nombre = esquemaNombreEspacio.safeParse(valores.nombre);
  if (!nombre.success) return { errores: { nombre: nombre.error.issues.map((i) => i.message) }, valores };
  const { supabase, organizacionId } = await obtenerContexto();
  const { data, error } = await supabase.from("organizaciones").update({ nombre: nombre.data }).eq("id", organizacionId).select("id");
  if (error || !data?.length) return { error: "No se pudo guardar. Solo el propietario o un administrador puede cambiar el nombre.", valores };
  refresh();
  return { ok: true, valores: { nombre: nombre.data } };
}

/** Quita el permiso de Google Calendar. Los eventos ya creados se quedan en el calendario. */
export async function desconectarGoogleCalendar() {
  const { supabase, usuarioId } = await obtenerContexto();
  await desconectarGoogle(supabase, usuarioId);
  refresh();
}

/**
 * Enlace firmado para subir la portada directo a Storage desde el navegador, sin cargar allí el cliente
 * de Supabase. La ruta la decide el servidor (carpeta del espacio); las políticas de storage.objects
 * vuelven a comprobar que el usuario puede escribir en ella.
 */
export async function enlaceSubidaPortada(): Promise<{ ruta: string; url: string } | { error: string }> {
  const { supabase, organizacionId } = await obtenerContexto();
  const ruta = `${organizacionId}/portada-${crypto.randomUUID()}.webp`;
  const { data, error } = await supabase.storage.from(BUCKET_PAGINAS).createSignedUploadUrl(ruta);
  if (error || !data) return { error: "No se pudo preparar la subida de la foto. Inténtalo de nuevo." };
  return { ruta, url: data.signedUrl };
}

const BUCKET_AVATARES = "avatares";
/** Nombre de las fotos de perfil que sube el entrenador en su carpeta de avatares. */
const NOMBRE_FOTO_PERFIL = /^perfil-[0-9a-f-]{36}\.webp$/;

/** Enlace firmado para subir la foto de perfil a avatares/{usuario}/ (solo su carpeta, política avatares_gestionar). */
export async function enlaceSubidaFotoPerfil(): Promise<{ ruta: string; url: string } | { error: string }> {
  const { supabase, usuarioId } = await obtenerContexto();
  const ruta = `${usuarioId}/perfil-${crypto.randomUUID()}.webp`;
  const { data, error } = await supabase.storage.from(BUCKET_AVATARES).createSignedUploadUrl(ruta);
  if (error || !data) return { error: "No se pudo preparar la subida de la foto. Inténtalo de nuevo." };
  return { ruta, url: data.signedUrl };
}

/** Borra de su carpeta las fotos de perfil que ya no usa. */
async function limpiarAvatares(supabase: Supabase, usuarioId: string, conservar: string | null) {
  const { data } = await supabase.storage.from(BUCKET_AVATARES).list(usuarioId, { limit: 100 });
  const sobrantes = (data ?? [])
    .filter((a) => NOMBRE_FOTO_PERFIL.test(a.name))
    .map((a) => `${usuarioId}/${a.name}`)
    .filter((ruta) => ruta !== conservar);
  if (sobrantes.length) await supabase.storage.from(BUCKET_AVATARES).remove(sobrantes);
}

/** Deja la foto ya subida como foto de perfil (perfiles.avatar_url guarda su URL pública). */
export async function guardarFotoPerfil(ruta: string): Promise<{ error?: string }> {
  const { supabase, usuarioId } = await obtenerContexto();
  const nombre = ruta.slice(usuarioId.length + 1);
  if (!ruta.startsWith(`${usuarioId}/`) || !NOMBRE_FOTO_PERFIL.test(nombre)) return { error: "La foto no es tuya." };
  const { data: subida } = await supabase.storage.from(BUCKET_AVATARES).list(usuarioId, { limit: 1, search: nombre });
  if (!subida?.some((a) => a.name === nombre)) return { error: "La foto no terminó de subir. Inténtalo de nuevo." };

  const url = supabase.storage.from(BUCKET_AVATARES).getPublicUrl(ruta).data.publicUrl;
  const { data, error } = await supabase.from("perfiles").update({ avatar_url: url }).eq("id", usuarioId).select("id");
  if (error || !data?.length) return { error: "No se pudo guardar la foto. Inténtalo de nuevo." };
  await limpiarAvatares(supabase, usuarioId, ruta);
  refresh();
  return {};
}

/** Quita la foto de perfil. Si la cuenta es de Google, la de Google vuelve cuando ingrese de nuevo con Google. */
export async function quitarFotoPerfil(): Promise<{ error?: string }> {
  const { supabase, usuarioId } = await obtenerContexto();
  const { data, error } = await supabase.from("perfiles").update({ avatar_url: null }).eq("id", usuarioId).select("id");
  if (error || !data?.length) return { error: "No se pudo quitar la foto. Inténtalo de nuevo." };
  await limpiarAvatares(supabase, usuarioId, null);
  refresh();
  return {};
}

export type EstadoPagina = { ok?: boolean; error?: string; errores?: Record<string, string[] | undefined> };

/** Borra de la carpeta del espacio las fotos que ya no usa la página (subidas y luego cambiadas o quitadas). */
async function limpiarFotos(supabase: Supabase, organizacionId: string, conservar: string | null) {
  const { data: archivos } = await supabase.storage.from(BUCKET_PAGINAS).list(organizacionId, { limit: 100 });
  const sobrantes = (archivos ?? []).map((a) => `${organizacionId}/${a.name}`).filter((ruta) => ruta !== conservar);
  if (sobrantes.length) await supabase.storage.from(BUCKET_PAGINAS).remove(sobrantes);
}

/** Página pública del espacio (/e/<slug>): enlace, visibilidad y todo su contenido. Solo propietario o admin (RLS). */
export async function guardarPagina(entrada: EntradaContenido): Promise<EstadoPagina> {
  const datos = esquemaContenido.safeParse(entrada);
  if (!datos.success) {
    // Cada error con su ruta completa ("diseno.boton", "metodos.0.titulo") y la de su sección ("metodos").
    const errores: Record<string, string[]> = {};
    for (const { path, message } of datos.error.issues) {
      for (const clave of new Set([path.join("."), String(path[0])])) (errores[clave] ??= []).push(message);
    }
    return { errores, error: "Revisa los campos marcados." };
  }

  const { supabase, organizacionId } = await obtenerContexto();
  if (datos.data.foto_ruta && !datos.data.foto_ruta.startsWith(`${organizacionId}/`)) return { error: "La foto no es de tu espacio." };

  const { data, error } = await supabase.from("organizaciones").update(datos.data).eq("id", organizacionId).select("id");
  // 23505: otro espacio ya usa ese enlace.
  if (error?.code === "23505") return { errores: { slug: ["Ese enlace ya está en uso. Prueba con otro."] }, error: "Revisa los campos marcados." };
  if (error || !data?.length) return { error: "No se pudo guardar. Solo el propietario o un administrador puede cambiar la página." };
  await limpiarFotos(supabase, organizacionId, datos.data.foto_ruta);
  refresh();
  return { ok: true };
}

/** Apaga la página y borra su contenido y su foto. El enlace se conserva para volver a usarlo. */
export async function eliminarPagina(): Promise<EstadoPagina> {
  const { supabase, organizacionId } = await obtenerContexto();
  const { data, error } = await supabase
    .from("organizaciones")
    .update({
      pagina_publica: false,
      titular: null,
      presentacion: null,
      foto_ruta: null,
      metodos: [],
      modalidad: null,
      ubicacion: null,
      experiencia_anos: null,
      certificaciones: null,
      instagram: null,
      whatsapp: null,
      testimonios: [],
      respuesta_horas: null,
      oferta_inicial: null,
      diseno: {},
    })
    .eq("id", organizacionId)
    .select("id");
  if (error || !data?.length) return { error: "No se pudo eliminar. Solo el propietario o un administrador puede hacerlo." };
  await limpiarFotos(supabase, organizacionId, null);
  refresh();
  return { ok: true };
}

/** Enlace t.me/<bot>?start=<codigo> para vincular el chat del usuario (el código vence en 30 min). */
export async function prepararTelegram(): Promise<{ url: string } | { error: string }> {
  const bot = botTelegram();
  if (!bot) return { error: "Telegram aún no está configurado en el servidor." };
  const { supabase } = await obtenerContexto();
  const { data: codigo, error } = await supabase.rpc("preparar_vinculo_telegram");
  if (error || !codigo) return { error: "No se pudo preparar el enlace. Inténtalo de nuevo." };
  return { url: `https://t.me/${bot}?start=${codigo}` };
}

export async function probarTelegram() {
  const { supabase } = await obtenerContexto();
  const { data, error } = await supabase.rpc("probar_telegram");
  if (error || !data) return { error: "No se pudo enviar la prueba. Vuelve a conectar Telegram." };
}

export async function desconectarTelegram() {
  const { supabase } = await obtenerContexto();
  const { error } = await supabase.rpc("desvincular_telegram");
  if (error) return { error: "No se pudo desconectar. Inténtalo de nuevo." };
  refresh();
}
