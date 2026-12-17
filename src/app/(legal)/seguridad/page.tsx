import type { Metadata } from "next";
import Link from "next/link";
import { RESPONSABLE } from "@/lib/sitio";

export const metadata: Metadata = {
  title: "Seguridad",
  description:
    "Dónde se guardan los datos de Blister Fitness, cómo se protegen y cómo reportar un fallo de seguridad.",
  alternates: { canonical: "/seguridad" },
};

/** Resumen de cómo se protegen los datos. Solo afirma lo que hace el código; si algo cambia, actualízalo. */
export default function PaginaSeguridad() {
  return (
    <article>
      <h1 className="titulo-display">Seguridad</h1>
      <p>
        Blister Fitness guarda datos delicados de los alumnos, como medidas,
        fotos y lesiones. Esto es lo que hacemos para protegerlos.
      </p>

      <h2>Dónde están los datos</h2>
      <p>
        La base de datos, el inicio de sesión y los archivos están en Supabase,
        con servidores en Estados Unidos. La aplicación la sirve Vercel. Todas
        las conexiones van cifradas (HTTPS).
      </p>

      <h2>Cada espacio, aislado</h2>
      <ul>
        <li>
          Cada espacio de trabajo está separado de los demás en la propia base
          de datos: las reglas de acceso por fila impiden que una cuenta lea o
          cambie datos de otro espacio, aunque lo intente desde fuera de la app.
        </li>
        <li>
          Dentro del espacio, cada papel (propietario, administrador,
          entrenador, asistente) ve y hace solo lo que le corresponde.
        </li>
        <li>
          El alumno solo ve su propio plan, sus series, sus turnos y sus cuotas.
        </li>
      </ul>

      <h2>Datos más delicados</h2>
      <ul>
        <li>
          Las fotos de progreso de los alumnos se guardan en almacenamiento
          privado y solo se abren con enlaces temporales.
        </li>
        <li>Los permisos de Google Calendar se guardan cifrados.</li>
        <li>
          Las constancias de lo que acepta el alumno no se pueden editar ni
          borrar desde la app.
        </li>
        <li>
          Cada cambio importante queda en un registro de auditoría con quién lo
          hizo y cuándo.
        </li>
      </ul>

      <h2>Reportar un fallo</h2>
      <p>
        Si encuentras un fallo de seguridad, escríbenos a{" "}
        <strong>{RESPONSABLE.correo}</strong> con el asunto «Seguridad» y cómo
        reproducirlo. Te respondemos lo antes posible y te contamos cuando esté
        resuelto. Te pedimos no publicarlo ni acceder a datos de otras personas
        mientras tanto.
      </p>

      <h2>Si algo pasa</h2>
      <p>
        Ningún sistema es infalible. Si ocurre un incidente que afecte tus
        datos, te avisaremos y lo informaremos a la Superintendencia de
        Industria y Comercio, como pide la ley. Más detalles en la{" "}
        <Link href="/privacidad">política de privacidad</Link>.
      </p>
    </article>
  );
}
