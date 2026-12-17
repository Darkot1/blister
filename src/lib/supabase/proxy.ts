import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

// "/e": página pública de cada espacio (/e/<slug>), para quien aún no es alumno.
// Textos legales y archivos para buscadores: los ve cualquiera, con o sin sesión.
// "/api/telegram": webhook del bot (lo llama Telegram, con su propio secreto).
// "/alumno/acceso": enlace que el entrenador manda al alumno; "/alumno/ingresar": su ingreso por correo.
const RUTAS_PUBLICAS = [
  "/ingresar", "/registro", "/recuperar", "/auth", "/e", "/ingreso", "/api/telegram",
  "/alumno/acceso", "/alumno/ingresar",
  "/privacidad", "/terminos", "/cookies", "/seguridad", "/eliminar-cuenta",
  "/robots.txt", "/sitemap.xml", "/opengraph-image",
];
const RUTAS_SOLO_INVITADOS = ["/ingresar", "/registro", "/recuperar", "/alumno/ingresar"];

const empiezaCon = (ruta: string, prefijos: string[]) =>
  prefijos.some((p) => ruta === p || ruta.startsWith(`${p}/`));

/** Refresca la sesión en cada petición y protege las rutas privadas. */
export async function actualizarSesion(request: NextRequest) {
  let respuesta = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesAGuardar, cabeceras) {
          for (const { name, value } of cookiesAGuardar) request.cookies.set(name, value);
          respuesta = NextResponse.next({ request });
          for (const { name, value, options } of cookiesAGuardar) respuesta.cookies.set(name, value, options);
          for (const [clave, valor] of Object.entries(cabeceras ?? {})) respuesta.headers.set(clave, valor);
        },
      },
    },
  );

  // Importante: llamar antes de generar cualquier respuesta.
  const { data } = await supabase.auth.getClaims();
  const hayUsuario = Boolean(data?.claims?.sub);
  const ruta = request.nextUrl.pathname;

  // "/" es la portada pública para quien no ha iniciado sesión (con sesión, va al panel; ver abajo).
  if (!hayUsuario && ruta !== "/" && !empiezaCon(ruta, RUTAS_PUBLICAS)) {
    const url = request.nextUrl.clone();
    url.pathname = empiezaCon(ruta, ["/alumno"]) ? "/alumno/ingresar" : "/ingresar";
    url.search = `?siguiente=${encodeURIComponent(ruta)}`;
    return redirigirConCookies(url, respuesta);
  }

  if (hayUsuario && (ruta === "/" || empiezaCon(ruta, RUTAS_SOLO_INVITADOS))) {
    const url = request.nextUrl.clone();
    // Una cuenta creada desde el enlace de un alumno va a su vista, no al panel del entrenador.
    // El metadato solo decide a dónde se redirige: lo que ve cada uno lo decide la base de datos.
    const metadatos = data?.claims?.user_metadata as { rol?: unknown } | undefined;
    url.pathname = metadatos?.rol === "alumno" ? "/alumno" : "/inicio";
    url.search = "";
    return redirigirConCookies(url, respuesta);
  }

  respuesta.headers.set("Cache-Control", "private, no-store");
  return respuesta;
}

function redirigirConCookies(url: URL, origen: NextResponse) {
  const redireccion = NextResponse.redirect(url);
  for (const cookie of origen.cookies.getAll()) redireccion.cookies.set(cookie);
  redireccion.headers.set("Cache-Control", "private, no-store");
  return redireccion;
}
