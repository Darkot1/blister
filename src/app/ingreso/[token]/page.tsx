import type { Metadata } from "next";
import { Suspense } from "react";
import { Marca } from "@/components/comunes/marca";
import { Pulso } from "@/components/ui/movimiento";
import { textosIngreso } from "@/lib/ingreso/textos";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { esTokenIngreso } from "@/lib/validaciones/ingreso";
import { FormularioIngreso } from "./formulario";

// El enlace es personal: no se indexa ni se manda a otros sitios.
export const metadata: Metadata = {
  title: "Ficha de ingreso",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

/** Ficha de ingreso que el entrenador manda al alumno: cuestionario de salud y autorizaciones. */
export default function PaginaIngreso({ params }: PageProps<"/ingreso/[token]">) {
  return (
    <main id="contenido" className="min-h-dvh px-5 py-10 sm:py-14">
      <div className="mx-auto w-full max-w-xl">
        <Marca className="mb-8" />
        <Suspense fallback={<Pulso className="h-96 rounded-[var(--radius-tarjeta)] bg-tinta/[0.06]" />}>
          <Contenido params={params} />
        </Suspense>
      </div>
    </main>
  );
}

async function Contenido({ params }: { params: PageProps<"/ingreso/[token]">["params"] }) {
  const { token } = await params;
  const secreto = process.env.FORMULARIO_SECRETO;
  const supabase = await crearClienteServidor();
  const { data: ingreso } =
    esTokenIngreso(token) && secreto ? await supabase.rpc("ver_ingreso_web", { p_secreto: secreto, p_token: token }) : { data: null };

  if (!ingreso) return <Mensaje titulo="Este enlace no existe">Revisa que lo copiaste completo o pide uno nuevo a tu entrenador.</Mensaje>;
  if (ingreso.estado === "completado")
    return <Mensaje titulo="Tu ficha ya está enviada">{ingreso.espacio} ya tiene tus respuestas. Si algo cambió, cuéntaselo a tu entrenador.</Mensaje>;
  if (ingreso.estado !== "pendiente")
    return <Mensaje titulo="Este enlace ya no sirve">Pide uno nuevo a tu entrenador en {ingreso.espacio}.</Mensaje>;

  return (
    <div className="rounded-[var(--radius-tarjeta)] bg-superficie p-6 ring-1 ring-linea sm:p-8">
      <h1 className="titulo-display text-[1.75rem] leading-tight">Hola, {ingreso.nombre}</h1>
      <p className="mt-2 text-grafito">
        Antes de empezar con {ingreso.espacio}, responde estas preguntas. Toma un par de minutos y ayuda a que tu entrenamiento sea seguro.
      </p>
      <div className="mt-6">
        <FormularioIngreso
          token={token}
          espacio={ingreso.espacio}
          pideFechaNacimiento={ingreso.pide_fecha_nacimiento}
          menorDeEdad={ingreso.menor_de_edad}
          textos={textosIngreso(ingreso.espacio)}
        />
      </div>
    </div>
  );
}

function Mensaje({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <div className="rounded-[var(--radius-tarjeta)] bg-superficie p-6 ring-1 ring-linea sm:p-8" role="status">
      <h1 className="titulo-display text-[1.5rem] leading-tight">{titulo}</h1>
      <p className="mt-2 text-grafito">{children}</p>
    </div>
  );
}
