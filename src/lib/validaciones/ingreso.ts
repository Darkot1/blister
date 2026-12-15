import { z } from "zod";
import { PREGUNTAS_SALUD } from "@/lib/ingreso/cuestionario";

/** Cada pregunta del cuestionario llega como "si" o "no" (radio obligatorio). */
const respuestas = Object.fromEntries(
  PREGUNTAS_SALUD.map((p) => [p.id, z.enum(["si", "no"], "Responde esta pregunta.")]),
) as Record<string, z.ZodEnum<{ si: "si"; no: "no" }>>;

export const esquemaIngreso = z.object({
  ...respuestas,
  detalle: z.string().trim().max(1000, "Máximo 1000 caracteres."),
  fecha_nacimiento: z.union([z.literal(""), z.iso.date("Revisa la fecha.")]),
  acudiente_nombre: z.string().trim().max(120),
  acudiente_parentesco: z.string().trim().max(40),
  acepta_datos_salud: z.literal("si", "Necesitamos esta autorización para guardar tus respuestas."),
  acepta_riesgos: z.literal("si", "Necesitamos que confirmes esto para empezar."),
  acepta_fotos: z.union([z.literal(""), z.literal("si")]),
});

export type DatosIngreso = z.infer<typeof esquemaIngreso>;

/** Token del enlace: 48 caracteres hex (24 bytes aleatorios). */
export const esTokenIngreso = (t: string) => /^[0-9a-f]{48}$/.test(t);
