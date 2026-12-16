import type { Metadata } from "next";
import { Suspense } from "react";
import { Encabezado } from "@/components/app/encabezado";
import { SelectorAcento } from "@/components/app/selector-acento";
import { SelectorTema } from "@/components/app/selector-tema";
import { Esqueleto } from "@/components/ui/esqueleto";
import { CabeceraTarjeta, Tarjeta } from "@/components/ui/tarjeta";
import { fechaCorta } from "@/lib/formato";
import { obtenerContexto, obtenerCuenta } from "@/lib/sesion";
import { googleConfigurado } from "@/lib/google/calendario";
import { TarjetaGoogle } from "./google";
import { TarjetaNombreEspacio } from "./nombre-espacio";
import { TarjetaPaginaPublica } from "./pagina-publica";
import { TarjetaPerfil } from "./perfil";
import { TarjetaReservas } from "./reservas";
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

export default function PaginaAjustes({ searchParams }: PageProps<"/configuracion">) {
  return (
    <>
      <Encabezado titulo="Ajustes" miga="Cuenta" descripcion="El nombre de tu espacio, tu perfil, tu página pública, las conexiones con Google y Telegram, tus horas para reservas y cómo se ve la app." />
      {/* Columnas en minmax(0,…): sin eso, un correo largo ensancha la tarjeta y la página se desplaza de lado en el celular. */}
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="min-w-0 space-y-4">
          <Suspense fallback={<Esqueleto className="h-40" />}>
            <NombreEspacio />
          </Suspense>
          <Suspense fallback={<Esqueleto className="h-48" />}>
            <PaginaPublica />
          </Suspense>
          <Suspense fallback={<Esqueleto className="h-80" />}>
            <MiPerfil />
          </Suspense>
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
        <div className="min-w-0 space-y-4">
          <Suspense fallback={<Esqueleto className="h-48" />}>
            <Google searchParams={searchParams} />
          </Suspense>
          <Suspense fallback={<Esqueleto className="h-48" />}>
            <Telegram />
          </Suspense>
          <Suspense fallback={<Esqueleto className="h-64" />}>
            <Reservas />
          </Suspense>
        </div>
      </div>
    </>
  );
}

async function Google({ searchParams }: { searchParams: PageProps<"/configuracion">["searchParams"] }) {
  const [{ google }, { supabase, usuarioId }] = await Promise.all([searchParams, obtenerContexto()]);
  const { data: conexion } = await supabase
    .from("conexiones_google")
    .select("correo_google, conectado_en")
    .eq("usuario_id", usuarioId)
    .maybeSingle();
  return <TarjetaGoogle resultado={typeof google === "string" ? google : undefined} conexion={conexion} configurado={googleConfigurado()} />;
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
  // Sin la tabla (migración aún no aplicada) o sin rol de entrenador, la tarjeta no aparece.
  if (error || !membresia || membresia.rol === "asistente") return null;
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
