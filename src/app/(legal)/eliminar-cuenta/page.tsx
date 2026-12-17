import type { Metadata } from "next";
import Link from "next/link";
import { RESPONSABLE } from "@/lib/sitio";

export const metadata: Metadata = {
  title: "Eliminar tu cuenta",
  description:
    "Cómo cerrar tu cuenta de Blister Fitness o pedir que se borren tus datos, y en cuánto tiempo respondemos.",
  alternates: { canonical: "/eliminar-cuenta" },
};

/** Cómo pedir el cierre de una cuenta o el borrado de datos. BORRADOR: ver TEXTOS_LEGALES_BORRADOR en lib/sitio.ts. */
export default function PaginaEliminarCuenta() {
  return (
    <article>
      <h1 className="titulo-display">Eliminar tu cuenta</h1>
      <p>
        Puedes cerrar tu cuenta o pedir que se borren tus datos cuando quieras,
        sin costo y sin dar explicaciones. Cómo hacerlo depende de si eres
        entrenador o alumno.
      </p>

      <h2>Si eres entrenador</h2>
      <ul>
        <li>
          Escribe a <strong>{RESPONSABLE.correo}</strong> desde el correo de tu
          cuenta, con el asunto «Eliminar mi cuenta». Si quieres una copia de
          tus datos antes, pídela en el mismo correo.
        </li>
        <li>
          Si eres propietario de un espacio, al cerrar tu cuenta se borra el
          espacio con sus alumnos, rutinas, sesiones, citas y fotos. Si en él
          trabaja más gente, avísales antes de pedirlo.
        </li>
        <li>
          Te confirmamos por correo cuando esté hecho. Se borra dentro de los 30
          días siguientes a tu solicitud.
        </li>
      </ul>

      <h2>Si eres alumno</h2>
      <ul>
        <li>
          Tus datos los registró tu entrenador, que es quien decide sobre ellos.
          Pídele que te elimine de su espacio. Si aún no tienes sesiones ni
          citas, puede hacerlo desde tu ficha y se borran al momento tu ficha de
          ingreso, mediciones, fotos, notas y planes. Si ya entrenaste con él,
          se borran dentro de los 15 días hábiles siguientes a tu pedido, y las
          sesiones y citas pasadas quedan como historial de su espacio.
        </li>
        <li>
          Si prefieres, escríbenos a <strong>{RESPONSABLE.correo}</strong> y le
          trasladamos tu solicitud. Si no responde, te ayudamos a ejercer tu
          derecho.
        </li>
        <li>
          También puedes retirar solo tu autorización de datos de salud o de
          fotos y seguir entrenando: pídeselo a tu entrenador o a nosotros. Esos
          datos se borran dentro de los 15 días hábiles siguientes.
        </li>
      </ul>

      <h2>Qué se conserva</h2>
      <p>
        Solo lo que una ley nos obligue a guardar, y únicamente para ese fin.
        Los plazos de cada tipo de dato están en la{" "}
        <Link href="/privacidad">política de privacidad</Link>.
      </p>

      <h2>Plazos de respuesta</h2>
      <p>
        Respondemos una consulta en máximo 10 días hábiles y un reclamo, como un
        pedido de borrado, en máximo 15 días hábiles. Si necesitamos más tiempo
        te avisamos el motivo, como dice la Ley 1581 de 2012.
      </p>
    </article>
  );
}
