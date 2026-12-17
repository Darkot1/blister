import type { miProgreso } from "@/lib/entrenamiento/progreso";

export type Datos = NonNullable<Awaited<ReturnType<typeof miProgreso>>>;
