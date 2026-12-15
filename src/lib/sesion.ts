import "server-only";
import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { crearClienteServidor } from "./supabase/servidor";

export type Contexto = {
  supabase: Awaited<ReturnType<typeof crearClienteServidor>>;
  usuarioId: string;
  /** Espacio de trabajo del entrenador. Invisible en la UI hasta la fase SaaS. */
  organizacionId: string;
};

/**
 * Capa de acceso a datos: verifica la sesión y resuelve el espacio de trabajo.
 * Usar en cada Server Component con datos y en cada Server Action.
 * Si el espacio está suspendido, lleva a /suspendido (la base de datos ya le niega el acceso).
 * Memorizada por petición: una pantalla la pide desde varios componentes.
 */
export const obtenerContexto = cache(async (): Promise<Contexto> => {
  const supabase = await crearClienteServidor();
  const { data: sesion } = await supabase.auth.getClaims();
  const usuarioId = sesion?.claims?.sub;
  if (!usuarioId) redirect("/ingresar");

  // Membresía y estado del espacio en un solo viaje (se paga en cada pantalla y cada acción).
  // tipos-bd.ts no declara relaciones, así que el embebido se tipa a mano.
  const { data } = await supabase
    .from("miembros_organizacion")
    .select("organizacion_id, organizaciones(estado)")
    .eq("usuario_id", usuarioId)
    .eq("estado", "activo")
    .order("creado_en", { ascending: true })
    .limit(1)
    .maybeSingle();
  const membresia = data as unknown as { organizacion_id: string; organizaciones: { estado: string } | null } | null;

  if (!membresia) {
    // Las cuentas de alumno no tienen espacio de trabajo: su lugar es /alumno.
    const metadatos = sesion?.claims?.user_metadata as { rol?: unknown } | undefined;
    if (metadatos?.rol === "alumno") redirect("/alumno");
    throw new Error("Tu cuenta no tiene un espacio de trabajo activo.");
  }
  // Suspendido: la RLS ya no deja ver el espacio (llega null) o llega con su estado.
  if (membresia.organizaciones?.estado !== "activo") redirect("/suspendido");

  return { supabase, usuarioId, organizacionId: membresia.organizacion_id };
});

/** ¿El usuario es superadministrador de la plataforma? Solo puede consultar su propia fila. */
export const esSuperadmin = cache(async () => {
  const { supabase, usuarioId } = await obtenerContexto();
  const { data } = await supabase
    .from("superadministradores")
    .select("usuario_id")
    .eq("usuario_id", usuarioId)
    .maybeSingle();
  return Boolean(data);
});

/**
 * Para las pantallas y acciones de /admin. Para cualquier otro usuario, la ruta no existe.
 * Es solo la puerta de la interfaz: las RPC admin_* vuelven a comprobarlo en la base de datos.
 */
export async function exigirSuperadmin() {
  if (!(await esSuperadmin())) notFound();
  return obtenerContexto();
}

/** Memorizada por petición: la barra lateral y el cajón móvil la piden a la vez. */
export const obtenerPerfil = cache(async () => {
  const { supabase, usuarioId } = await obtenerContexto();
  const { data, error } = await supabase
    .from("perfiles")
    .select("nombres, apellidos, avatar_url, acento")
    .eq("id", usuarioId)
    .maybeSingle();
  // Sin perfil, la app sigue (iniciales en vez de foto), pero el motivo no debe perderse:
  // p. ej. una columna nueva leída antes de aplicar su migración.
  if (error) console.error("No se pudo leer el perfil:", error.message);
  return data;
});

/** Datos de la cuenta para la pantalla de Ajustes: perfil, correo, rol y espacio de trabajo. */
export async function obtenerCuenta() {
  const { supabase, usuarioId, organizacionId } = await obtenerContexto();
  const [{ data: claims }, perfil, { data: membresia }, { data: organizacion }] = await Promise.all([
    supabase.auth.getClaims(),
    obtenerPerfil(),
    supabase
      .from("miembros_organizacion")
      .select("rol, creado_en")
      .eq("usuario_id", usuarioId)
      .eq("organizacion_id", organizacionId)
      .maybeSingle(),
    supabase.from("organizaciones").select("nombre").eq("id", organizacionId).maybeSingle(),
  ]);
  const proveedores = (claims?.claims?.app_metadata as { providers?: string[] } | undefined)?.providers ?? [];
  return {
    perfil,
    correo: typeof claims?.claims?.email === "string" ? claims.claims.email : null,
    proveedores,
    rol: membresia?.rol ?? null,
    miembroDesde: membresia?.creado_en ?? null,
    espacio: organizacion?.nombre ?? null,
  };
}
