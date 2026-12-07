import type { Metadata } from "next";
import { FormularioNuevaClave } from "../formularios";

export const metadata: Metadata = { title: "Nueva contraseña" };

export default function PaginaNuevaClave() {
  return (
    <>
      <h1 className="titulo-display text-[2.75rem] leading-[0.95]">Nueva contraseña</h1>
      <p className="mt-2.5 mb-7 text-tenue">Elige la contraseña que usarás para ingresar.</p>
      <FormularioNuevaClave />
    </>
  );
}
