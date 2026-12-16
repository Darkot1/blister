import { Smartphone } from "lucide-react";
import { BotonAccion } from "@/components/ui/boton-accion";
import { Tarjeta } from "@/components/ui/tarjeta";
import type { Contexto } from "@/lib/sesion";
import { desconectarCuentaAlumno } from "../acciones";
import { EnlaceAcceso } from "./enlace-acceso";

/** Si el alumno ya ve su plan en la app; si no, el enlace para invitarlo. */
export async function AccesoApp({
  supabase,
  alumnoId,
  nombre,
  usuarioId,
}: {
  supabase: Contexto["supabase"];
  alumnoId: string;
  nombre: string;
  usuarioId: string | null;
}) {
  const conectado = Boolean(usuarioId);
  // Si la cuenta conectada es de alguien del equipo, el enlace lo abrió el entrenador y no el alumno.
  const { count: delEquipo } = usuarioId
    ? await supabase
        .from("miembros_organizacion")
        .select("usuario_id", { count: "exact", head: true })
        .eq("usuario_id", usuarioId)
    : { count: 0 };

  const { data: pendiente } = conectado
    ? { data: null }
    : await supabase
        .from("accesos_alumno")
        .select("vence_en")
        .eq("alumno_id", alumnoId)
        .eq("estado", "pendiente")
        .gt("vence_en", new Date().toISOString())
        .maybeSingle();

  return (
    <Tarjeta className="mb-4 flex flex-wrap items-start justify-between gap-4 p-4">
      <div className="flex min-w-0 items-start gap-3">
        <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-[var(--radius-control)] bg-hueso text-grafito">
          <Smartphone className="size-4" />
        </span>
        <div>
          <p className="text-sm font-semibold">App del alumno</p>
          <p className="text-sm text-tenue">
            {delEquipo
              ? `Quedó conectada una cuenta de tu equipo, no la de ${nombre}. Desconéctala y mándale un enlace nuevo.`
              : conectado
                ? `${nombre} ve su plan de cada día, apunta sus entrenos y te cuenta cómo le fue cada semana.`
                : `Invita a ${nombre} para que vea su plan de cada día desde su celular.`}
          </p>
        </div>
      </div>
      {conectado ? (
        <BotonAccion
          accion={desconectarCuentaAlumno.bind(null, alumnoId)}
          textoPendiente="Desconectando…"
          confirmacion={{
            titulo: "Desconectar la app",
            texto: `${nombre} dejará de ver su plan. Para volver a conectarlo tendrás que mandarle un enlace nuevo.`,
            textoConfirmar: "Desconectar",
          }}
        >
          Desconectar
        </BotonAccion>
      ) : (
        <EnlaceAcceso alumnoId={alumnoId} nombre={nombre} hayPendiente={Boolean(pendiente)} />
      )}
    </Tarjeta>
  );
}
