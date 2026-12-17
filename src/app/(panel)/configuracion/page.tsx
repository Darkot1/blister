import type { Metadata } from "next";
import { Suspense } from "react";
import { Encabezado } from "@/components/comunes/encabezado";
import { SelectorAcento } from "@/components/comunes/selector-acento";
import { SelectorTema } from "@/components/comunes/selector-tema";
import { Esqueleto } from "@/components/ui/esqueleto";
import Link from "next/link";
import { CalendarClock, Palette, Plug, Store, UserRound } from "lucide-react";
import { CabeceraTarjeta, Tarjeta } from "@/components/ui/tarjeta";
import { fechaCorta } from "@/lib/formato";
import { obtenerContexto, obtenerCuenta } from "@/lib/sesion";
import { googleConfigurado } from "@/lib/google/calendario";
import { TarjetaGoogle } from "./google";
import { TarjetaNombreEspacio } from "./nombre-espacio";
import { TarjetaPaginaPublica } from "./pagina-publica";
import { TarjetaPerfil } from "./perfil";
import { TarjetaReservas } from "./reservas/tarjeta";
import { TarjetaTelegram } from "./telegram";
import { telegramConfigurado } from "@/lib/telegram/config";

export const metadata: Metadata = { title: "Ajustes" };

const ROL: Record<string, string> = {
  propietario: "Propietario",
  admin: "Administrador",
  entrenador: "Entrenador",
  asistente: "Asistente",
};

const PROVEEDOR: Record<string, string> = { email: "Correo y contraseña", google: "Google" };

const SECCIONES = [
  { clave: "perfil", texto: "Perfil", Icono: UserRound },
  { clave: "horario", texto: "Horario", Icono: CalendarClock },
  { clave: "espacio", texto: "Espacio", Icono: Store },
  { clave: "conexiones", texto: "Conexiones", Icono: Plug },
  { clave: "apariencia", texto: "Apariencia", Icono: Palette },
] as const;
type Seccion = (typeof SECCIONES)[number]["clave"];

export default function PaginaAjustes({ searchParams }: PageProps<"/configuracion">) {
  return (
    <>
      <Encabezado titulo="Ajustes" miga="Cuenta" descripcion="Tu perfil, tu horario de reservas, el nombre y la página de tu espacio, Google y Telegram, y cómo se ve la app." />
      <Suspense fallback={<Esqueleto className="h-96" />}>
        <Secciones searchParams={searchParams} />
      </Suspense>
    </>
  );
}

/** Una sección a la vez, elegida con las pestañas (?seccion=…): así nada queda al fondo de la página. */
async function Secciones({ searchParams }: { searchParams: PageProps<"/configuracion">["searchParams"] }) {
  const parametros = await searchParams;
  const pedida = typeof parametros.seccion === "string" ? parametros.seccion : undefined;
  // Al volver de conectar Google (?google=…) se abre Conexiones para ver el resultado.
  const activa: Seccion =
    SECCIONES.find((s) => s.clave === pedida)?.clave ?? (typeof parametros.google === "string" ? "conexiones" : "perfil");

  return (
    <div className="space-y-6">
      {/* En el celular las 5 pestañas caben en una fila (ícono arriba, nombre abajo) sin desplazarse de lado. */}
      <nav aria-label="Secciones de Ajustes">
        <div className="grid grid-cols-5 gap-0.5 rounded-[var(--radius-control)] bg-hueso p-0.5 sm:inline-flex sm:gap-0">
          {SECCIONES.map(({ clave, texto, Icono }) => {
            const activo = activa === clave;
            return (
              <Link
                key={clave}
                href={`/configuracion?seccion=${clave}`}
                scroll={false}
                aria-current={activo ? "page" : undefined}
                className={`flex min-w-0 flex-col items-center justify-center gap-1 rounded-[calc(var(--radius-control)-2px)] px-1 py-2 text-[0.6875rem] leading-none transition-[color,background-color,transform] duration-150 ease-salida active:scale-[0.97] sm:h-8 sm:flex-row sm:gap-1.5 sm:px-3 sm:py-0 sm:text-sm ${
                  activo ? "bg-tinta font-semibold text-sobre-tinta" : "text-grafito hover:text-tinta"
                }`}
              >
                <Icono aria-hidden className="size-4 shrink-0" />
                <span className="max-w-full truncate">{texto}</span>
              </Link>
            );
          })}
        </div>
      </nav>

      {activa === "perfil" && (
        <div className="max-w-3xl">
          <Suspense fallback={<Esqueleto className="h-80" />}>
            <MiPerfil />
          </Suspense>
        </div>
      )}
      {activa === "horario" && (
        <div className="max-w-4xl">
          <Suspense fallback={<Esqueleto className="h-[36rem]" />}>
            <Reservas />
          </Suspense>
        </div>
      )}
      {activa === "espacio" && (
        <div className="max-w-3xl space-y-4">
          <Suspense fallback={<Esqueleto className="h-40" />}>
            <NombreEspacio />
          </Suspense>
          <Suspense fallback={<Esqueleto className="h-48" />}>
            <PaginaPublica />
          </Suspense>
        </div>
      )}
      {activa === "conexiones" && (
        // Columnas en minmax(0,…): sin eso, un correo largo ensancha la tarjeta y la página se desplaza de lado en el celular.
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-2">
          <Suspense fallback={<Esqueleto className="h-48" />}>
            <Google resultado={typeof parametros.google === "string" ? parametros.google : undefined} />
          </Suspense>
          <Suspense fallback={<Esqueleto className="h-48" />}>
            <Telegram />
          </Suspense>
        </div>
      )}
      {activa === "apariencia" && (
        <div className="max-w-3xl">
          <Tarjeta className="overflow-hidden">
            <section aria-labelledby="titulo-apariencia">
              <CabeceraTarjeta id="titulo-apariencia" titulo="Apariencia" />
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-linea p-5">
                <p className="text-sm text-grafito">Hierro oscuro o papel claro: elige el que mejor leas en tu pantalla.</p>
                <SelectorTema />
              </div>
              <div className="p-5">
                <SelectorAcento />
                <p className="mt-2.5 text-xs text-tenue">
                  El del botón principal y lo que está pasando ahora. Se guarda en tu cuenta y te sigue en todos tus dispositivos.
                </p>
              </div>
            </section>
          </Tarjeta>
        </div>
      )}
    </div>
  );
}

async function Google({ resultado }: { resultado?: string }) {
  const { supabase, usuarioId } = await obtenerContexto();
  const { data: conexion } = await supabase
    .from("conexiones_google")
    .select("correo_google, conectado_en")
    .eq("usuario_id", usuarioId)
    .maybeSingle();
  return <TarjetaGoogle resultado={resultado} conexion={conexion} configurado={googleConfigurado()} />;
}

async function Telegram() {
  const { supabase, usuarioId } = await obtenerContexto();
  const { data } = await supabase.from("conexiones_telegram").select("chat_id, vinculado_en").eq("usuario_id", usuarioId).maybeSingle();
  return <TarjetaTelegram vinculadoEn={data?.chat_id ? data.vinculado_en : null} configurado={telegramConfigurado()} />;
}

/** Horas libres para reservas: solo quien entrena (propietario, admin o entrenador) abre las suyas. */
async function Reservas() {
  const { supabase, usuarioId, organizacionId } = await obtenerContexto();
  const [{ data: membresia }, { data: franjas, error }] = await Promise.all([
    supabase.from("miembros_organizacion").select("rol").eq("organizacion_id", organizacionId).eq("usuario_id", usuarioId).maybeSingle(),
    supabase
      .from("horarios_reserva")
      .select("id, dia_semana, desde, hasta, duracion_minutos")
      .eq("organizacion_id", organizacionId)
      .eq("entrenador_id", usuarioId),
  ]);
  if (error || !membresia) return <Nota>No se pudo cargar tu horario. Recarga la página.</Nota>;
  if (membresia.rol === "asistente")
    return <Nota>Solo quien entrena (propietario, administrador o entrenador) abre horas para reservas.</Nota>;
  return <TarjetaReservas franjas={franjas ?? []} />;
}

async function NombreEspacio() {
  const { supabase, usuarioId, organizacionId } = await obtenerContexto();
  const [{ data: espacio }, { data: membresia }] = await Promise.all([
    supabase.from("organizaciones").select("nombre").eq("id", organizacionId).single(),
    supabase.from("miembros_organizacion").select("rol").eq("organizacion_id", organizacionId).eq("usuario_id", usuarioId).maybeSingle(),
  ]);
  if (!espacio) return null;
  return <TarjetaNombreEspacio nombre={espacio.nombre} editable={membresia?.rol === "propietario" || membresia?.rol === "admin"} />;
}

async function PaginaPublica() {
  const { supabase, usuarioId, organizacionId } = await obtenerContexto();
  const [{ data: espacio }, { data: membresia }] = await Promise.all([
    supabase.from("organizaciones").select("slug, pagina_publica").eq("id", organizacionId).single(),
    supabase.from("miembros_organizacion").select("rol").eq("organizacion_id", organizacionId).eq("usuario_id", usuarioId).maybeSingle(),
  ]);
  if (!espacio) return null;
  return (
    <TarjetaPaginaPublica
      activa={espacio.pagina_publica}
      slug={espacio.slug}
      editable={membresia?.rol === "propietario" || membresia?.rol === "admin"}
    />
  );
}

async function MiPerfil() {
  const { perfil, correo, proveedores, rol, miembroDesde, espacio } = await obtenerCuenta();
  const nombre = perfil ? `${perfil.nombres} ${perfil.apellidos}`.trim() : "";
  const filas: [string, string][] = [
    ["Correo", correo ?? "—"],
    ["Rol", rol ? ROL[rol] ?? rol : "—"],
    ["Espacio de trabajo", espacio ?? "—"],
    ["Ingresa con", proveedores.length ? proveedores.map((p) => PROVEEDOR[p] ?? p).join(" y ") : "—"],
    ["Miembro desde", fechaCorta(miembroDesde)],
  ];

  return <TarjetaPerfil nombre={nombre} correo={correo} perfil={perfil} filas={filas} />;
}

function Nota({ children }: { children: React.ReactNode }) {
  return <p className="rounded-[var(--radius-tarjeta)] bg-superficie p-5 text-sm text-grafito ring-1 ring-linea">{children}</p>;
}
