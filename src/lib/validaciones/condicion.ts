import { z } from "zod";
import { SEVERIDADES, TIPOS_CONDICION } from "@/lib/condiciones";

const textoOpcional = (max: number, mensaje: string) =>
  z
    .string()
    .trim()
    .max(max, mensaje)
    .transform((v) => (v === "" ? null : v))
    .nullable()
    .default(null);

/**
 * Lesión o condición del alumno. La zona llega como un solo campo: `r:<id>` (región), `a:<id>`
 * (articulación) o vacío (sin zona); aquí se reparte en las dos columnas de la tabla.
 */
export const esquemaCondicion = z
  .object({
    tipo: z.enum(TIPOS_CONDICION, { error: "Elige el tipo" }),
    zona: z
      .string()
      .trim()
      .default("")
      .refine((v) => v === "" || /^[ra]:[0-9a-f-]{36}$/i.test(v), "Elige una zona de la lista"),
    severidad: z
      .union([z.enum(SEVERIDADES), z.literal("")], { error: "Elige la severidad" })
      .default("")
      .transform((v) => (v === "" ? null : v)),
    descripcion: z.string().trim().min(1, "Describe la condición").max(500, "Resúmela en 500 caracteres o menos"),
    fecha_inicio: z
      .string()
      .trim()
      .default("")
      .refine((v) => v === "" || /^\d{4}-\d{2}-\d{2}$/.test(v), "Fecha no válida")
      .transform((v) => (v === "" ? null : v)),
    notas_entrenador: textoOpcional(2000, "Las notas son demasiado largas"),
  })
  .transform(({ zona, ...c }) => ({
    ...c,
    region_corporal_id: zona.startsWith("r:") ? zona.slice(2) : null,
    articulacion_id: zona.startsWith("a:") ? zona.slice(2) : null,
  }));

export type DatosCondicion = z.infer<typeof esquemaCondicion>;
