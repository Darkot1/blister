import { describe, expect, it } from "vitest";
import { rutaInterna } from "@/lib/rutas";
import { esquemaAlumno, esquemaMedicion, esquemaObjetivo, valoresDe } from "@/lib/validaciones/alumno";
import { esquemaCita } from "@/lib/validaciones/cita";
import { esquemaEjercicio, slugDe } from "@/lib/validaciones/maestros";
import { esquemaPlan, esquemaRutina, type RutinaEntrada } from "@/lib/validaciones/rutina";

const UUID = "3f1c2d4e-5a6b-4c7d-8e9f-0a1b2c3d4e5f";

describe("rutaInterna (redirecciones abiertas)", () => {
  it("deja pasar rutas internas con query y hash", () => {
    expect(rutaInterna("/alumnos?x=1#a")).toBe("/alumnos?x=1#a");
    expect(rutaInterna("/")).toBe("/");
  });

  it.each([
    "//evil.com",
    "/\\evil.com",
    "https://evil.com",
    "evil.com",
    "/..//evil.com",
    "/\t/evil.com",
    "",
    null,
    42,
  ])("rechaza %j", (valor) => {
    expect(rutaInterna(valor)).toBe("/inicio");
  });

  it("usa el valor por defecto indicado", () => {
    expect(rutaInterna("//x", "/ingresar")).toBe("/ingresar");
  });
});

describe("alumno", () => {
  it("esquemaAlumno: limpia y valida", () => {
    const r = esquemaAlumno.parse({
      nombres: " Ana ",
      apellidos: "Ruiz",
      correo: "",
      telefono: " ",
      fecha_nacimiento: "1990-05-01",
      fecha_inicio: "",
    });
    expect(r).toMatchObject({ nombres: "Ana", correo: null, telefono: null, fecha_inicio: null, estado: "activo" });
    expect(esquemaAlumno.safeParse({ nombres: "", apellidos: "x", correo: "", telefono: "", fecha_nacimiento: "", fecha_inicio: "" }).success).toBe(false);
    expect(esquemaAlumno.safeParse({ nombres: "a", apellidos: "x", correo: "no", telefono: "", fecha_nacimiento: "", fecha_inicio: "" }).success).toBe(false);
    expect(esquemaAlumno.safeParse({ nombres: "a", apellidos: "x", correo: "", telefono: "", fecha_nacimiento: "01/05/1990", fecha_inicio: "" }).success).toBe(false);
  });

  it("esquemaObjetivo: sin tipo no puede haber nombre ni fecha", () => {
    expect(esquemaObjetivo.safeParse({}).success).toBe(true);
    expect(esquemaObjetivo.safeParse({ objetivo_tipo: "", objetivo_nombre: "Correr" }).success).toBe(false);
    expect(esquemaObjetivo.safeParse({ objetivo_tipo: "fuerza", objetivo_nombre: "Sentadilla 100 kg" }).success).toBe(true);
  });

  it("esquemaMedicion: decimales con coma, rangos y al menos una medida", () => {
    const vacias = {
      medido_en: "2026-12-06", peso_kg: "", estatura_cm: "", grasa_corporal_pct: "", cintura_cm: "", cadera_cm: "",
      pecho_cm: "", brazo_izq_cm: "", brazo_der_cm: "", muslo_izq_cm: "", muslo_der_cm: "", notas: "",
    };
    expect(esquemaMedicion.safeParse(vacias).success).toBe(false);
    expect(esquemaMedicion.parse({ ...vacias, peso_kg: "72,5" }).peso_kg).toBe(72.5);
    expect(esquemaMedicion.safeParse({ ...vacias, peso_kg: "0" }).success).toBe(false);
    expect(esquemaMedicion.safeParse({ ...vacias, grasa_corporal_pct: "101" }).success).toBe(false);
    expect(esquemaMedicion.safeParse({ ...vacias, peso_kg: "abc" }).success).toBe(false);
  });

  it("valoresDe ignora los campos internos de React ($ACTION…) y los archivos", () => {
    const fd = new FormData();
    fd.set("nombres", "Ana");
    fd.set("$ACTION_ID_1", "x");
    fd.set("foto", new Blob(["x"]));
    expect(valoresDe(fd)).toEqual({ nombres: "Ana" });
  });
});

describe("cita", () => {
  const cita = { alumno_id: UUID, fecha: "2026-12-10", hora: "07:30", duracion: "60" };
  it("acepta una cita válida y convierte la duración", () => {
    const r = esquemaCita.parse(cita);
    expect(r).toMatchObject({ duracion: 60, tipo: "entrenamiento", plan_dia_id: null, notas: null });
  });
  it("rechaza horas, duraciones y alumnos inválidos", () => {
    expect(esquemaCita.safeParse({ ...cita, hora: "24:00" }).success).toBe(false);
    expect(esquemaCita.safeParse({ ...cita, hora: "7:30" }).success).toBe(false);
    expect(esquemaCita.safeParse({ ...cita, duracion: "50" }).success).toBe(false);
    expect(esquemaCita.safeParse({ ...cita, alumno_id: "x" }).success).toBe(false);
  });
});

describe("ejercicio propio", () => {
  const base = { nombre: "Remo con banda", tipo: "fuerza", dificultad: "", es_unilateral: false, descripcion: "", instrucciones: "", equipos: [] };
  it("exige al menos un músculo principal y sin repetidos", () => {
    expect(esquemaEjercicio.safeParse({ ...base, musculos: [] }).success).toBe(false);
    expect(esquemaEjercicio.safeParse({ ...base, musculos: [{ id: UUID, rol: "secundario" }] }).success).toBe(false);
    expect(esquemaEjercicio.safeParse({ ...base, musculos: [{ id: UUID, rol: "principal" }, { id: UUID, rol: "secundario" }] }).success).toBe(false);
    const ok = esquemaEjercicio.parse({ ...base, musculos: [{ id: UUID, rol: "principal" }] });
    expect(ok.dificultad).toBeNull();
  });

  it("slugDe quita tildes y símbolos", () => {
    expect(slugDe("Glúteo menor")).toBe("gluteo_menor");
    expect(slugDe("  Peña -- (Ñandú)!  ")).toBe("pena_nandu");
    expect(slugDe("x".repeat(80))).toHaveLength(50);
  });
});

describe("rutina y plan", () => {
  const ejercicio = {
    ejercicio_id: UUID, series: 3, repeticiones: "8-12", peso: 40, unidad_peso: "kg" as const,
    descanso_segundos: 90, tempo: "", rir: 2, rpe: null, notas: "",
  };
  const rutina: RutinaEntrada = {
    nombre: "Torso / Pierna",
    descripcion: "",
    tipo_objetivo: "hipertrofia",
    dias: [{ nombre: "Torso A", bloques: [{ nombre: "A", tipo: "fuerza", rondas: null, descanso_segundos: null, notas: "", ejercicios: [ejercicio] }] }],
  };

  it("acepta una rutina válida y deja los textos vacíos en null", () => {
    const r = esquemaRutina.parse(rutina);
    expect(r.descripcion).toBeNull();
    expect(r.dias[0].bloques[0].ejercicios[0].tempo).toBeNull();
  });

  it("aplica los límites de la prescripción", () => {
    const con = (cambio: Partial<typeof ejercicio>) => ({
      ...rutina,
      dias: [{ ...rutina.dias[0], bloques: [{ ...rutina.dias[0].bloques[0], ejercicios: [{ ...ejercicio, ...cambio }] }] }],
    });
    expect(esquemaRutina.safeParse(con({ series: 0 })).success).toBe(false);
    expect(esquemaRutina.safeParse(con({ series: 2.5 })).success).toBe(false);
    expect(esquemaRutina.safeParse(con({ rir: 11 })).success).toBe(false);
    expect(esquemaRutina.safeParse(con({ peso: -1 })).success).toBe(false);
    expect(esquemaRutina.safeParse({ ...rutina, dias: [] }).success).toBe(false);
    expect(esquemaRutina.safeParse({ ...rutina, dias: Array(8).fill(rutina.dias[0]) }).success).toBe(false);
  });

  it("tipo_objetivo: acepta null y los objetivos conocidos, rechaza otros", () => {
    expect(esquemaRutina.safeParse({ ...rutina, tipo_objetivo: null }).success).toBe(true);
    expect(esquemaRutina.safeParse({ ...rutina, tipo_objetivo: "inventado" }).success).toBe(false);
  });

  // Regresión (corregido el 2026-12-06): la validación usa `v in ETIQUETA_TIPO_OBJETIVO`, que
  // también es verdadero para propiedades heredadas de Object.prototype ("constructor", "toString"…).
  // planes/plantillas.tipo_objetivo no tienen check en la base, así que se guardaría tal cual.
  it("tipo_objetivo rechaza nombres heredados de Object.prototype", () => {
    expect(esquemaRutina.safeParse({ ...rutina, tipo_objetivo: "constructor" }).success).toBe(false);
  });

  it("el plan acepta ids en días, bloques y ejercicios (edición en su sitio)", () => {
    const plan = {
      ...rutina,
      dias: [{ ...rutina.dias[0], id: UUID, bloques: [{ ...rutina.dias[0].bloques[0], id: UUID, ejercicios: [{ ...ejercicio, id: UUID }] }] }],
    };
    expect(esquemaPlan.safeParse(plan).success).toBe(true);
    expect(esquemaPlan.safeParse({ ...plan, dias: [{ ...plan.dias[0], id: "no-uuid" }] }).success).toBe(false);
  });
});
