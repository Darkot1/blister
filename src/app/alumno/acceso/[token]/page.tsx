import type { Metadata } from "next";
import { Suspense } from "react";
import { Pulso } from "@/components/ui/movimiento";
import { clasesBoton } from "@/components/ui/boton";
import { esTokenAcceso } from "@/lib/alumno/plan-hoy";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { salirAlumno } from "../../acciones";
import { BotonConectar, FormularioCorreoAlumno } from "../../formularios";

export const metadata: Metadata = { title: "Tu acceso a Blister" };

/**
 * Enlace que el entrenador manda al alumno. Sin sesión: pide su correo y le manda un enlace para entrar.
 * Con sesión: conecta esa cuenta con el alumno (el enlace se valida en la base al conectar).
 */
export default function PaginaAccesoAlumno({ params }: PageProps<"/alumno/acceso/[token]">) {
  return (
    <Suspense fallback={<Pulso className="h-72 rounded-[var(--radius-tarjeta)] bg-tinta/[0.06]" />}>
      <Contenido params={params} />
    </Suspense>
  );
}

async function Contenido({ params }: { params: PageProps<"/alumno/acceso/[token]">["params"] }) {
  const { token } = await params;
  if (!esTokenAcceso(token)) {
    return <Caja titulo="Este enlace no es válido">Revisa que lo copiaste completo o pide uno nuevo a tu entrenador.</Caja>;
  }

  const supabase = await crearClienteServidor();
  const { data } = await supabase.auth.getClaims();
  const correo = typeof data?.claims?.email === "string" ? data.claims.email : null;

  if (!data?.claims?.sub) {
    return (
      <Caja titulo="Tu entrenamiento, en tu celular">
        Tu entrenador te invitó a ver tu plan en Blister. Escribe tu nombre y tu correo: te mandamos un enlace para entrar, sin contraseña.
        <div className="mt-6">
          <FormularioCorreoAlumno token={token} />
        </div>
      </Caja>
    );
  }

  // Si quien abre el enlace tiene un espacio de trabajo, probablemente es el entrenador probándolo.
  const { count: espacios } = await supabase
    .from("miembros_organizacion")
    .select("usuario_id", { count: "exact", head: true })
    .eq("usuario_id", data.claims.sub);

  return (
    <Caja titulo="Conecta tu cuenta">
      {Boolean(espacios) && (
        <p className="mb-4 rounded-[var(--radius-control)] bg-hueso p-3 text-sm text-tinta">
          Tienes abierta una cuenta de entrenador. Si este enlace es para tu alumno, no lo conectes tú: mándaselo para que lo abra
          en su celular.
        </p>
      )}
      Vas a conectar {correo ? <strong className="font-semibold text-tinta">{correo}</strong> : "esta cuenta"} con tu entrenador. Desde ahí
      verás tu plan de cada día.
      <div className="mt-6 space-y-3">
        <BotonConectar token={token} />
        <form action={salirAlumno.bind(null, token)}>
          <button type="submit" className={clasesBoton("secundario", "w-full")}>No soy yo, salir</button>
        </form>
      </div>
    </Caja>
  );
}

function Caja({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <div className="rounded-[var(--radius-tarjeta)] bg-superficie p-6 ring-1 ring-linea sm:p-8">
      <h1 className="titulo-display text-[1.75rem] leading-tight">{titulo}</h1>
      <div className="mt-2 text-grafito">{children}</div>
    </div>
  );
}
