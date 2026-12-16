import type { Contexto } from "@/lib/sesion";

/** Las URLs firmadas duran una hora: de sobra para ver la lista o la ficha. */
const VIGENCIA_S = 3600;

/**
 * Firma de una vez las fotos de perfil de varios alumnos (bucket privado fotos-progreso; `alumnos.foto_url`
 * guarda la ruta). Devuelve ruta → URL; las que no se pudieron firmar quedan fuera y se ven las iniciales.
 */
export async function firmarFotosPerfil(supabase: Contexto["supabase"], rutas: (string | null | undefined)[]): Promise<Map<string, string>> {
  const unicas = [...new Set(rutas.filter((r): r is string => Boolean(r)))];
  if (!unicas.length) return new Map();
  const { data } = await supabase.storage.from("fotos-progreso").createSignedUrls(unicas, VIGENCIA_S);
  return new Map((data ?? []).flatMap((f) => (f.path && f.signedUrl && !f.error ? [[f.path, f.signedUrl] as const] : [])));
}
