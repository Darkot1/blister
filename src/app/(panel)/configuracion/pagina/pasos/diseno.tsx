"use client";

import { PanelDiseno } from "../diseno/panel";
import type { PropsPaso } from "./comun";

export function PasoDiseno({ b, actualizar, errores }: PropsPaso) {
  return <PanelDiseno diseno={b.diseno} errores={errores} alCambiar={(cambio) => actualizar((x) => ({ ...x, diseno: cambio(x.diseno) }))} />;
}
