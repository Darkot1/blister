import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { FormularioCorreoAlumno } from "../formularios";

export const metadata: Metadata = { title: "Entrar como alumno" };

/** Ingreso del alumno que ya conectó su cuenta: un enlace a su correo, sin contraseña. */
export default function PaginaIngresarAlumno() {
  return (
    <div className="rounded-[var(--radius-tarjeta)] bg-superficie p-6 ring-1 ring-linea sm:p-8">
      <h1 className="titulo-display text-[1.75rem] leading-tight">Ver mi entrenamiento</h1>
      <p className="mt-2 mb-6 text-grafito">
        Escribe el correo con el que conectaste tu cuenta y te mandamos un enlace y un código para entrar. ¿Es tu primera vez? Usa el enlace que te
        mandó tu entrenador.
      </p>
      <FormularioCorreoAlumno />
      <Link href="/" className="mt-6 inline-flex items-center gap-1.5 text-sm text-grafito underline-offset-2 hover:text-tinta hover:underline">
        <ArrowLeft aria-hidden className="size-4" />
        Volver al inicio
      </Link>
    </div>
  );
}
