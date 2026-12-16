// Tipos de la base de datos (subconjunto usado por la app).
// Para regenerar el archivo completo:
//   npx supabase gen types typescript --project-id xxhynsflkytaielhtnpn > src/lib/supabase/tipos-bd.ts

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

/** Una junta de la oficina ya terminada: lo que se pidió y el resultado (historial, no se edita). */
export type JuntaFila = {
  id: string;
  organizacion_id: string;
  alumno_id: string | null;
  autor_id: string | null;
  pedido: string;
  /** El CasoJunta tal como lo ve el entrenador (lib/agentes/juntas.ts). */
  resultado: Json;
  modelos: string[];
  creado_en: string;
};

/** Lesión, dolor o limitación de un alumno (la leen los agentes de la oficina). */
export type CondicionFila = {
  id: string;
  alumno_id: string;
  tipo: "lesion" | "limitacion" | "dolor" | "restriccion" | "otro";
  region_corporal_id: string | null;
  articulacion_id: string | null;
  descripcion: string;
  severidad: "leve" | "moderada" | "alta" | null;
  estado: "activo" | "resuelto" | "inactivo";
  fecha_inicio: string | null;
  fecha_resolucion: string | null;
  notas_entrenador: string | null;
  creado_en: string;
  actualizado_en: string;
};

/** Cuota de un alumno: monto, vencimiento y, si ya se pagó, cuándo y cómo. */
export type CuotaFila = {
  id: string;
  organizacion_id: string;
  alumno_id: string;
  concepto: string;
  monto: number;
  moneda: string;
  vence_el: string;
  pagada_en: string | null;
  metodo: "efectivo" | "transferencia" | "tarjeta" | "otro" | null;
  notas: string | null;
  creado_por: string | null;
  creado_en: string;
  actualizado_en: string;
};

/** Cuota pendiente que ve el alumno en su app (mis_cuotas). */
export type MiCuota = {
  id: string;
  espacio: string;
  concepto: string;
  monto: number;
  moneda: string;
  vence_el: string;
  vencida: boolean;
};

/** Fila de la RPC admin_usuarios (superadministrador). */
export type UsuarioAdmin = {
  id: string;
  nombres: string;
  apellidos: string;
  avatar_url: string | null;
  correo: string | null;
  proveedores: string[];
  creado_en: string;
  ultimo_ingreso: string | null;
  confirmado: boolean;
  es_superadmin: boolean;
  espacios: Json;
};

/** Fila de la RPC admin_accesos (bitácora del superadministrador). */
export type AccesoAdmin = {
  id: string;
  creado_en: string;
  accion: "ver_espacio" | "suspender" | "reactivar";
  motivo: string | null;
  espacio_id: string | null;
  espacio: string | null;
  superadmin: string | null;
};

type Tabla<Row, Insert, Update = Partial<Insert>> = {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: [];
};

export type AlumnoFila = {
  id: string;
  organizacion_id: string;
  usuario_id: string | null;
  nombres: string;
  apellidos: string;
  fecha_nacimiento: string | null;
  correo: string | null;
  telefono: string | null;
  foto_url: string | null;
  estado: string;
  fecha_inicio: string | null;
  creado_en: string;
  actualizado_en: string;
};

export type MedicionFila = {
  id: string;
  alumno_id: string;
  registrado_por: string | null;
  medido_en: string;
  peso_kg: number | null;
  estatura_cm: number | null;
  grasa_corporal_pct: number | null;
  cintura_cm: number | null;
  cadera_cm: number | null;
  pecho_cm: number | null;
  brazo_izq_cm: number | null;
  brazo_der_cm: number | null;
  muslo_izq_cm: number | null;
  muslo_der_cm: number | null;
  notas: string | null;
  creado_en: string;
};

export type NotaFila = {
  id: string;
  alumno_id: string;
  autor_id: string;
  contenido: string;
  creado_en: string;
  actualizado_en: string;
  archivado_en: string | null;
};

export type ObjetivoFila = {
  id: string;
  alumno_id: string;
  tipo: string;
  nombre: string;
  descripcion: string | null;
  valor_meta: number | null;
  unidad: string | null;
  es_principal: boolean;
  fecha_inicio: string;
  fecha_meta: string | null;
  estado: string;
  creado_en: string;
  actualizado_en: string;
};

export type PerfilFila = {
  id: string;
  nombres: string;
  apellidos: string;
  avatar_url: string | null;
  telefono: string | null;
  /** Color de señal de la app (Ajustes → Apariencia); 'naranja' por defecto. */
  acento: string;
  creado_en: string;
  actualizado_en: string;
};

export type OrganizacionFila = {
  id: string;
  nombre: string;
  slug: string;
  zona_horaria: string;
  estado: string;
  /** /e/<slug> visible y aceptando solicitudes. */
  pagina_publica: boolean;
  presentacion: string | null;
  titular: string | null;
  /** Portada en el bucket paginas-publicas ({organizacion_id}/...). */
  foto_ruta: string | null;
  metodos: MetodoTrabajo[];
  modalidad: "presencial" | "en_linea" | "mixta" | null;
  ubicacion: string | null;
  experiencia_anos: number | null;
  certificaciones: string | null;
  instagram: string | null;
  whatsapp: string | null;
  /** Diseño de la página (orden de secciones, color, portada…). Se lee con normalizarDiseno(). */
  diseno: Json;
  /** Testimonios de alumnos publicados con su permiso (máximo 6). */
  testimonios: Testimonio[];
  /** En cuántas horas responde las solicitudes (1 a 72). */
  respuesta_horas: number | null;
  /** Oferta para empezar, en la portada ("Primera sesión gratis"). */
  oferta_inicial: string | null;
  creado_en: string;
  actualizado_en: string;
};

/** Lo que llega del formulario de la página pública: el entrenador la acepta (crea el alumno) o la descarta. */
export type SolicitudFila = {
  id: string;
  organizacion_id: string;
  tipo: "registro" | "contacto";
  nombres: string;
  apellidos: string;
  correo: string | null;
  telefono: string | null;
  objetivo: string | null;
  mensaje: string | null;
  fecha_nacimiento: string | null;
  lesiones: string | null;
  /** HMAC de la IP de quien envió (no reversible); solo para limitar envíos. */
  origen: string | null;
  estado: "nueva" | "aceptada" | "descartada";
  alumno_id: string | null;
  /** Cuándo autorizó el tratamiento de sus datos; null en solicitudes anteriores a la autorización. */
  autoriza_datos_en: string | null;
  creado_en: string;
  actualizado_en: string;
};

/** Un método de trabajo de la página pública ("Cómo trabajo"). */
export type MetodoTrabajo = { titulo: string; descripcion: string };

/** Un testimonio de la página pública: quién (como el alumno lo autorizó), qué dice y, opcional, su resultado. */
export type Testimonio = { nombre: string; texto: string; resultado: string };

/** Respuesta de la RPC pagina_publica. */
export type PaginaPublica = Pick<
  OrganizacionFila,
  | "nombre"
  | "titular"
  | "presentacion"
  | "foto_ruta"
  | "metodos"
  | "modalidad"
  | "ubicacion"
  | "experiencia_anos"
  | "certificaciones"
  | "instagram"
  | "whatsapp"
  | "diseno"
  | "testimonios"
  | "respuesta_horas"
  | "oferta_inicial"
> & {
  entrenadores: {
    nombres: string;
    apellidos: string;
    avatar_url: string | null;
  }[];
};

export type MiembroFila = {
  id: string;
  organizacion_id: string;
  usuario_id: string;
  rol: string;
  estado: string;
  creado_en: string;
  actualizado_en: string;
};

export type EjercicioFila = {
  id: string;
  organizacion_id: string | null;
  creado_por: string | null;
  nombre: string;
  descripcion: string | null;
  instrucciones: string | null;
  errores_comunes: string | null;
  consejos_entrenador: string | null;
  dificultad: string | null;
  tipo: string;
  es_unilateral: boolean;
  video_url: string | null;
  imagen_url: string | null;
  es_global: boolean;
  estado: string;
  creado_en: string;
  actualizado_en: string;
};

export type MusculoFila = {
  id: string;
  grupo_muscular_id: string;
  nombre: string;
  slug: string;
  descripcion: string | null;
  orden: number;
  /** Vacío = catálogo global; con valor = músculo propio de esa organización. */
  organizacion_id: string | null;
  creado_por: string | null;
  creado_en: string;
};

/** Google Calendar conectado por un usuario. Los tokens van cifrados (ver lib/google/calendario.ts). */
export type ConexionGoogleFila = {
  usuario_id: string;
  correo_google: string;
  refresh_token_cifrado: string;
  acceso_cifrado: string | null;
  acceso_expira_en: string | null;
  calendario_id: string;
  conectado_en: string;
  actualizado_en: string;
};

export type ConexionTelegramFila = {
  usuario_id: string;
  chat_id: number | null;
  codigo: string | null;
  codigo_expira_en: string | null;
  vinculado_en: string | null;
  ultimo_resumen: string | null;
  ultimo_resumen_semanal: string | null;
  creado_en: string;
  actualizado_en: string;
};

export type FotoProgresoFila = {
  id: string;
  alumno_id: string;
  subida_por: string | null;
  ruta_storage: string;
  capturada_en: string;
  categoria: "frente" | "espalda" | "izquierda" | "derecha" | "otra";
  visibilidad: "solo_entrenador" | "alumno";
  notas: string | null;
  creado_en: string;
};

export type CitaFila = {
  id: string;
  organizacion_id: string;
  entrenador_id: string;
  alumno_id: string;
  sesion_id: string | null;
  tipo: string;
  inicia_en: string;
  termina_en: string;
  estado: string;
  notas: string | null;
  /** Evento en el Google Calendar del entrenador (null = sin sincronizar). */
  google_evento_id: string | null;
  /** Último error al sincronizar con Google (null = sin error). */
  google_error: string | null;
  google_pendiente: boolean;
  google_avisar: boolean;
  creado_en: string;
  actualizado_en: string;
};

export type PlantillaFila = {
  id: string;
  organizacion_id: string;
  creado_por: string;
  nombre: string;
  descripcion: string | null;
  tipo_objetivo: string | null;
  estado: string;
  creado_en: string;
  actualizado_en: string;
};

export type PlanFila = {
  id: string;
  organizacion_id: string;
  alumno_id: string;
  creado_por: string;
  plantilla_origen_id: string | null;
  nombre: string;
  descripcion: string | null;
  tipo_objetivo: string | null;
  fecha_inicio: string;
  fecha_fin: string | null;
  estado: string;
  creado_en: string;
  actualizado_en: string;
};

export type SesionFila = {
  id: string;
  organizacion_id: string;
  alumno_id: string;
  plan_id: string | null;
  plan_dia_id: string | null;
  programada_para: string | null;
  iniciada_en: string | null;
  completada_en: string | null;
  estado: string;
  rpe_sesion: number | null;
  notas: string | null;
  /** true si el alumno la registró desde su vista. */
  registrada_por_alumno: boolean;
  /** Lo que escribió el alumno al terminar (aparte de las notas del equipo). */
  comentario_alumno: string | null;
  creado_en: string;
  actualizado_en: string;
};

/** Revisión semanal que envía el alumno: del 1 al 5, peso opcional. Solo lectura para el equipo. */
export type RevisionSemanalFila = {
  id: string;
  organizacion_id: string;
  alumno_id: string;
  /** El lunes de esa semana (YYYY-MM-DD). */
  semana: string;
  sueno: number;
  alimentacion: number;
  energia: number;
  peso_kg: number | null;
  medicion_id: string | null;
  comentario: string | null;
  creado_en: string;
  actualizado_en: string;
};

/** Ejercicio de una sesión (copiado del plan al agendar, o añadido aparte). */
export type SesionEjercicioFila = {
  id: string;
  sesion_id: string;
  plan_ejercicio_id: string | null;
  ejercicio_id: string;
  orden: number;
  notas: string | null;
  /** Copia de lo que pedía el plan al crear la sesión (no cambia si después se edita el plan). */
  prescripcion: PrescripcionSesion | null;
};

/** Forma de `sesion_ejercicios.prescripcion`. */
export type PrescripcionSesion = {
  series: number | null;
  repeticiones: string | null;
  peso: number | null;
  unidad_peso: string;
  descanso_segundos: number | null;
  tempo: string | null;
  rir: number | null;
  rpe: number | null;
  notas: string | null;
};

/** Serie realizada: lo que el alumno hizo de verdad (peso, repeticiones, esfuerzo). */
export type SesionSerieFila = {
  id: string;
  sesion_ejercicio_id: string;
  numero_serie: number;
  peso: number | null;
  unidad_peso: "kg" | "lb";
  repeticiones: number | null;
  duracion_segundos: number | null;
  rpe: number | null;
  rir: number | null;
  completada: boolean;
  notas: string | null;
  creado_en: string;
};

/** Común a plantilla_dias y plan_dias. */
type DiaBase = {
  id: string;
  nombre: string;
  orden: number;
  descripcion: string | null;
};

export type BloqueFila = {
  id: string;
  nombre: string;
  tipo: string;
  orden: number;
  descanso_segundos: number | null;
  rondas: number | null;
  notas: string | null;
};

export type PrescripcionFila = {
  id: string;
  ejercicio_id: string;
  orden: number;
  series: number | null;
  repeticiones: string | null;
  peso: number | null;
  unidad_peso: string;
  descanso_segundos: number | null;
  tempo: string | null;
  rir: number | null;
  rpe: number | null;
  notas: string | null;
};

export type IngresoAlumnoFila = {
  id: string;
  organizacion_id: string;
  alumno_id: string;
  token_hash: string;
  estado: "pendiente" | "completado" | "anulado";
  creado_por: string | null;
  creado_en: string;
  vence_en: string;
  completado_en: string | null;
};

export type TipoAceptacion =
  | "datos_salud"
  | "riesgos_ejercicio"
  | "fotos_progreso";

/** Constancia de aceptación (solo se inserta, por completar_ingreso_web). */
export type AceptacionAlumnoFila = {
  id: string;
  organizacion_id: string;
  alumno_id: string;
  ingreso_id: string | null;
  tipo: TipoAceptacion;
  aceptado: boolean;
  version_texto: string;
  medio: "enlace_ingreso";
  otorgada_por: "alumno" | "acudiente";
  acudiente_nombre: string | null;
  acudiente_parentesco: string | null;
  origen: string | null;
  creado_en: string;
};

export type CuestionarioSaludFila = {
  id: string;
  organizacion_id: string;
  alumno_id: string;
  ingreso_id: string | null;
  version: string;
  respuestas: Record<string, boolean>;
  detalle: string | null;
  requiere_revision: boolean;
  creado_en: string;
};

/** Lo que ve quien abre /ingreso/<token> (ver_ingreso_web). */
export type IngresoPublico = {
  estado: "pendiente" | "completado" | "anulado" | "vencido";
  nombre: string;
  espacio: string;
  pide_fecha_nacimiento: boolean;
  menor_de_edad: boolean;
};

type Opcional<T, K extends keyof T> = Omit<T, K> & Partial<Pick<T, K>>;

/** Enlace de acceso del alumno a la app (el token no se guarda, solo su hash). */
export type AccesoAlumnoFila = {
  id: string;
  organizacion_id: string;
  alumno_id: string;
  token_hash: string;
  estado: "pendiente" | "usado" | "anulado";
  creado_por: string | null;
  creado_en: string;
  vence_en: string;
  usado_en: string | null;
  usado_por: string | null;
};

/** Lo que ve el alumno en /alumno: una entrada por cada espacio donde está conectado. */
export type EjercicioDelDia = {
  nombre: string;
  instrucciones: string | null;
  video_url: string | null;
  series: number | null;
  repeticiones: string | null;
  peso: number | null;
  unidad_peso: "kg" | "lb";
  descanso_segundos: number | null;
  tempo: string | null;
  rir: number | null;
  rpe: number | null;
  notas: string | null;
};
export type BloqueDelDia = {
  nombre: string;
  tipo: string;
  rondas: number | null;
  descanso_segundos: number | null;
  notas: string | null;
  ejercicios: EjercicioDelDia[];
};
export type MiPlanHoy = {
  alumno_id: string;
  nombres: string;
  espacio: string;
  /** El entreno de hoy que registró él, si lo hay. */
  entreno: { id: string; estado: "en_curso" | "completada" } | null;
  /** Si ya envió la revisión de esta semana. */
  revision_semana: boolean;
  plan: {
    nombre: string;
    descripcion: string | null;
    dias: { id: string; nombre: string; hoy: boolean }[];
    hoy: {
      nombre: string;
      descripcion: string | null;
      bloques: BloqueDelDia[];
    } | null;
  } | null;
};

/** Un entreno que el alumno registra (mi_entreno). */
export type MiEntreno = {
  id: string;
  alumno_id: string;
  estado: "en_curso" | "completada";
  completada_en: string | null;
  rpe: number | null;
  comentario: string | null;
  dia: string | null;
  ejercicios: {
    id: string;
    nombre: string;
    video_url: string | null;
    instrucciones: string | null;
    prescripcion: Pick<
      EjercicioDelDia,
      | "series"
      | "repeticiones"
      | "peso"
      | "unidad_peso"
      | "descanso_segundos"
      | "tempo"
      | "rir"
      | "rpe"
      | "notas"
    > | null;
    series: {
      id: string;
      numero_serie: number;
      peso: number | null;
      unidad_peso: "kg" | "lb";
      repeticiones: number | null;
      completada: boolean;
    }[];
  }[];
};

/** La revisión de esta semana del alumno (mi_revision_semanal). */
export type MiRevisionSemanal = {
  alumno_id: string;
  nombres: string;
  semana: string;
  revision: Pick<
    RevisionSemanalFila,
    "sueno" | "alimentacion" | "energia" | "peso_kg" | "comentario"
  > | null;
};

export type Database = {
  public: {
    Tables: {
      accesos_alumno: Tabla<
        AccesoAlumnoFila,
        Opcional<
          AccesoAlumnoFila,
          | "id"
          | "estado"
          | "creado_por"
          | "creado_en"
          | "vence_en"
          | "usado_en"
          | "usado_por"
        >
      >;
      alumnos: Tabla<
        AlumnoFila,
        Opcional<
          AlumnoFila,
          | "id"
          | "usuario_id"
          | "fecha_nacimiento"
          | "correo"
          | "telefono"
          | "foto_url"
          | "estado"
          | "fecha_inicio"
          | "creado_en"
          | "actualizado_en"
        >
      >;
      mediciones: Tabla<
        MedicionFila,
        Opcional<
          MedicionFila,
          | "id"
          | "registrado_por"
          | "medido_en"
          | "peso_kg"
          | "estatura_cm"
          | "grasa_corporal_pct"
          | "cintura_cm"
          | "cadera_cm"
          | "pecho_cm"
          | "brazo_izq_cm"
          | "brazo_der_cm"
          | "muslo_izq_cm"
          | "muslo_der_cm"
          | "notas"
          | "creado_en"
        >
      >;
      juntas: Tabla<
        JuntaFila,
        Opcional<
          JuntaFila,
          "id" | "alumno_id" | "autor_id" | "modelos" | "creado_en"
        >
      >;
      condiciones_alumno: Tabla<
        CondicionFila,
        Opcional<
          CondicionFila,
          | "id"
          | "region_corporal_id"
          | "articulacion_id"
          | "severidad"
          | "estado"
          | "fecha_inicio"
          | "fecha_resolucion"
          | "notas_entrenador"
          | "creado_en"
          | "actualizado_en"
        >
      >;
      cuotas: Tabla<
        CuotaFila,
        Opcional<
          CuotaFila,
          | "id"
          | "moneda"
          | "pagada_en"
          | "metodo"
          | "notas"
          | "creado_por"
          | "creado_en"
          | "actualizado_en"
        >
      >;
      notas_alumno: Tabla<
        NotaFila,
        Opcional<
          NotaFila,
          "id" | "creado_en" | "actualizado_en" | "archivado_en"
        >
      >;
      objetivos_alumno: Tabla<
        ObjetivoFila,
        Opcional<
          ObjetivoFila,
          | "id"
          | "descripcion"
          | "valor_meta"
          | "unidad"
          | "es_principal"
          | "fecha_inicio"
          | "fecha_meta"
          | "estado"
          | "creado_en"
          | "actualizado_en"
        >
      >;
      perfiles: Tabla<
        PerfilFila,
        Opcional<
          PerfilFila,
          | "nombres"
          | "apellidos"
          | "avatar_url"
          | "telefono"
          | "acento"
          | "creado_en"
          | "actualizado_en"
        >
      >;
      organizaciones: Tabla<
        OrganizacionFila,
        Opcional<
          OrganizacionFila,
          | "id"
          | "zona_horaria"
          | "estado"
          | "pagina_publica"
          | "presentacion"
          | "titular"
          | "foto_ruta"
          | "metodos"
          | "modalidad"
          | "ubicacion"
          | "experiencia_anos"
          | "certificaciones"
          | "instagram"
          | "whatsapp"
          | "diseno"
          | "testimonios"
          | "respuesta_horas"
          | "oferta_inicial"
          | "creado_en"
          | "actualizado_en"
        >
      >;
      /** Se escriben solo por las funciones de la ficha de ingreso (la API solo las lee). */
      ingresos_alumno: Tabla<
        IngresoAlumnoFila,
        Opcional<
          IngresoAlumnoFila,
          | "id"
          | "estado"
          | "creado_por"
          | "creado_en"
          | "vence_en"
          | "completado_en"
        >
      >;
      aceptaciones_alumno: Tabla<
        AceptacionAlumnoFila,
        Opcional<
          AceptacionAlumnoFila,
          | "id"
          | "ingreso_id"
          | "medio"
          | "acudiente_nombre"
          | "acudiente_parentesco"
          | "origen"
          | "creado_en"
        >
      >;
      cuestionarios_salud: Tabla<
        CuestionarioSaludFila,
        Opcional<
          CuestionarioSaludFila,
          "id" | "ingreso_id" | "detalle" | "creado_en"
        >
      >;
      solicitudes: Tabla<
        SolicitudFila,
        Opcional<
          SolicitudFila,
          | "id"
          | "apellidos"
          | "correo"
          | "telefono"
          | "objetivo"
          | "mensaje"
          | "fecha_nacimiento"
          | "lesiones"
          | "origen"
          | "estado"
          | "alumno_id"
          | "autoriza_datos_en"
          | "creado_en"
          | "actualizado_en"
        >
      >;
      miembros_organizacion: Tabla<
        MiembroFila,
        Opcional<
          MiembroFila,
          "id" | "rol" | "estado" | "creado_en" | "actualizado_en"
        >
      >;
      conexiones_google: Tabla<
        ConexionGoogleFila,
        Opcional<
          ConexionGoogleFila,
          | "acceso_cifrado"
          | "acceso_expira_en"
          | "calendario_id"
          | "conectado_en"
          | "actualizado_en"
        >
      >;
      conexiones_telegram: Tabla<
        ConexionTelegramFila,
        Opcional<
          ConexionTelegramFila,
          | "chat_id"
          | "codigo"
          | "codigo_expira_en"
          | "vinculado_en"
          | "ultimo_resumen"
          | "ultimo_resumen_semanal"
          | "creado_en"
          | "actualizado_en"
        >
      >;
      fotos_progreso: Tabla<
        FotoProgresoFila,
        Opcional<
          FotoProgresoFila,
          | "id"
          | "subida_por"
          | "capturada_en"
          | "visibilidad"
          | "notas"
          | "creado_en"
        >
      >;
      citas: Tabla<
        CitaFila,
        Opcional<
          CitaFila,
          | "id"
          | "sesion_id"
          | "tipo"
          | "estado"
          | "notas"
          | "google_evento_id"
          | "google_error"
          | "google_pendiente"
          | "google_avisar"
          | "creado_en"
          | "actualizado_en"
        >
      >;
      ejercicios: Tabla<
        EjercicioFila,
        Opcional<
          EjercicioFila,
          | "id"
          | "creado_por"
          | "descripcion"
          | "instrucciones"
          | "errores_comunes"
          | "consejos_entrenador"
          | "dificultad"
          | "tipo"
          | "es_unilateral"
          | "video_url"
          | "imagen_url"
          | "es_global"
          | "estado"
          | "creado_en"
          | "actualizado_en"
        >
      >;
      ejercicios_equipamiento: Tabla<
        { ejercicio_id: string; equipamiento_id: string },
        { ejercicio_id: string; equipamiento_id: string }
      >;
      equipamiento: Tabla<
        { id: string; nombre: string; slug: string },
        { id?: string; nombre: string; slug: string }
      >;
      grupos_musculares: Tabla<
        {
          id: string;
          nombre: string;
          slug: string;
          region_corporal_id: string;
          orden: number;
        },
        {
          id?: string;
          nombre: string;
          slug: string;
          region_corporal_id: string;
          orden?: number;
        }
      >;
      ejercicios_musculos: Tabla<
        { ejercicio_id: string; musculo_id: string; rol: string },
        { ejercicio_id: string; musculo_id: string; rol: string }
      >;
      superadministradores: Tabla<
        { usuario_id: string; creado_en: string },
        { usuario_id: string; creado_en?: string }
      >;
      plantillas: Tabla<
        PlantillaFila,
        Opcional<
          PlantillaFila,
          | "id"
          | "descripcion"
          | "tipo_objetivo"
          | "estado"
          | "creado_en"
          | "actualizado_en"
        >
      >;
      plantilla_dias: Tabla<
        DiaBase & { plantilla_id: string },
        Opcional<DiaBase & { plantilla_id: string }, "id" | "descripcion">
      >;
      plantilla_bloques: Tabla<
        BloqueFila & { plantilla_dia_id: string },
        Partial<BloqueFila> & {
          plantilla_dia_id: string;
          nombre: string;
          tipo: string;
        }
      >;
      plantilla_ejercicios: Tabla<
        PrescripcionFila & { plantilla_bloque_id: string },
        Partial<PrescripcionFila> & {
          plantilla_bloque_id: string;
          ejercicio_id: string;
        }
      >;
      planes: Tabla<
        PlanFila,
        Opcional<
          PlanFila,
          | "id"
          | "plantilla_origen_id"
          | "descripcion"
          | "tipo_objetivo"
          | "fecha_inicio"
          | "fecha_fin"
          | "estado"
          | "creado_en"
          | "actualizado_en"
        >
      >;
      plan_dias: Tabla<
        DiaBase & { plan_id: string; dia_semana: number | null },
        Opcional<
          DiaBase & { plan_id: string; dia_semana: number | null },
          "id" | "descripcion" | "dia_semana"
        >
      >;
      plan_bloques: Tabla<
        BloqueFila & { plan_dia_id: string },
        Partial<BloqueFila> & {
          plan_dia_id: string;
          nombre: string;
          tipo: string;
        }
      >;
      plan_ejercicios: Tabla<
        PrescripcionFila & { plan_bloque_id: string },
        Partial<PrescripcionFila> & {
          plan_bloque_id: string;
          ejercicio_id: string;
        }
      >;
      sesiones: Tabla<
        SesionFila,
        Opcional<
          SesionFila,
          | "id"
          | "plan_id"
          | "plan_dia_id"
          | "programada_para"
          | "iniciada_en"
          | "completada_en"
          | "estado"
          | "rpe_sesion"
          | "notas"
          | "registrada_por_alumno"
          | "comentario_alumno"
          | "creado_en"
          | "actualizado_en"
        >
      >;
      revisiones_semanales: Tabla<
        RevisionSemanalFila,
        Opcional<
          RevisionSemanalFila,
          | "id"
          | "peso_kg"
          | "medicion_id"
          | "comentario"
          | "creado_en"
          | "actualizado_en"
        >
      >;
      sesion_ejercicios: Tabla<
        SesionEjercicioFila,
        Opcional<
          SesionEjercicioFila,
          "id" | "plan_ejercicio_id" | "orden" | "notas" | "prescripcion"
        >
      >;
      sesion_series: Tabla<
        SesionSerieFila,
        Opcional<
          SesionSerieFila,
          | "id"
          | "peso"
          | "unidad_peso"
          | "repeticiones"
          | "duracion_segundos"
          | "rpe"
          | "rir"
          | "completada"
          | "notas"
          | "creado_en"
        >
      >;
      musculos: Tabla<
        MusculoFila,
        Opcional<
          MusculoFila,
          | "id"
          | "descripcion"
          | "orden"
          | "organizacion_id"
          | "creado_por"
          | "creado_en"
        >
      >;
      regiones_corporales: Tabla<
        {
          id: string;
          nombre: string;
          slug: string;
          vista: "frontal" | "posterior" | "ambas";
          orden: number;
        },
        {
          id?: string;
          nombre: string;
          slug: string;
          vista: "frontal" | "posterior" | "ambas";
          orden?: number;
        }
      >;
      articulaciones: Tabla<
        {
          id: string;
          region_corporal_id: string | null;
          nombre: string;
          slug: string;
          orden: number;
        },
        {
          id?: string;
          region_corporal_id?: string | null;
          nombre: string;
          slug: string;
          orden?: number;
        }
      >;
      /** Músculos que cruzan o cargan cada articulación (catálogo global, solo lectura). */
      articulaciones_musculos: Tabla<
        { articulacion_id: string; musculo_id: string },
        { articulacion_id: string; musculo_id: string }
      >;
    };
    Views: { [_ in never]: never };
    Functions: {
      admin_panel: { Args: Record<string, never>; Returns: Json };
      admin_usuarios: { Args: Record<string, never>; Returns: UsuarioAdmin[] };
      admin_detalle_espacio: {
        Args: { p_organizacion_id: string };
        Returns: Json;
      };
      admin_accesos: { Args: { p_limite?: number }; Returns: AccesoAdmin[] };
      admin_cambiar_estado_espacio: {
        Args: {
          p_organizacion_id: string;
          p_estado: "activo" | "suspendido";
          p_motivo?: string;
        };
        Returns: undefined;
      };
      asignar_plantilla: {
        Args: {
          p_plantilla_id: string;
          p_alumno_id: string;
          p_fecha_inicio?: string;
          p_nombre?: string;
        };
        Returns: string;
      };
      guardar_plantilla: {
        Args: {
          p_plantilla_id: string | null;
          p_organizacion_id: string;
          p_nombre: string;
          p_descripcion: string | null;
          p_tipo_objetivo: string | null;
          p_dias: Json;
        };
        Returns: string;
      };
      guardar_plan: {
        Args: {
          p_plan_id: string;
          p_nombre: string;
          p_descripcion: string | null;
          p_tipo_objetivo: string | null;
          p_dias: Json;
        };
        Returns: undefined;
      };
      rellenar_sesion_desde_dia: {
        Args: { p_sesion_id: string; p_plan_dia_id: string };
        Returns: undefined;
      };
      /** Series completadas del alumno, planas (una fila por serie; ejercicio/serie null si la sesión no tiene series). */
      historial_progreso_alumno: {
        Args: { p_alumno_id: string; p_limite?: number };
        Returns: {
          sesion_id: string;
          fecha: string | null;
          dia: string | null;
          rpe_sesion: number | null;
          ejercicio_id: string | null;
          ejercicio: string | null;
          grupos_principales: string[];
          grupos_secundarios: string[];
          numero_serie: number | null;
          peso_kg: number | null;
          repeticiones: number | null;
          rpe: number | null;
          rir: number | null;
        }[];
      };
      activar_plan: { Args: { p_plan_id: string }; Returns: undefined };
      iniciar_sesion_desde_plan: {
        Args: { p_plan_dia_id: string; p_programada_para?: string };
        Returns: string;
      };
      pagina_publica: {
        Args: { p_slug: string };
        Returns: PaginaPublica | null;
      };
      enviar_solicitud_web: {
        Args: {
          p_secreto: string;
          p_origen: string;
          p_slug: string;
          p_tipo: "registro" | "contacto";
          p_nombres: string;
          p_apellidos: string;
          p_correo: string;
          p_telefono: string;
          p_objetivo: string;
          p_mensaje: string;
          p_autoriza: boolean;
          p_fecha_nacimiento: string | null;
          p_lesiones: string;
        };
        Returns: string;
      };
      aceptar_solicitud: { Args: { p_solicitud_id: string }; Returns: string };
      crear_enlace_ingreso: { Args: { p_alumno_id: string }; Returns: string };
      ver_ingreso_web: {
        Args: { p_secreto: string; p_token: string };
        Returns: IngresoPublico | null;
      };
      completar_ingreso_web: {
        Args: {
          p_secreto: string;
          p_origen: string;
          p_token: string;
          p_version_cuestionario: string;
          p_respuestas: Record<string, boolean>;
          p_detalle: string;
          p_version_textos: string;
          p_acepta_datos_salud: boolean;
          p_acepta_riesgos: boolean;
          p_acepta_fotos: boolean;
          p_fecha_nacimiento: string | null;
          p_acudiente_nombre: string;
          p_acudiente_parentesco: string;
        };
        Returns: undefined;
      };
      paginas_publicas: {
        Args: Record<string, never>;
        Returns: { slug: string; actualizado_en: string }[];
      };
      preparar_vinculo_telegram: {
        Args: Record<string, never>;
        Returns: string;
      };
      desvincular_telegram: { Args: Record<string, never>; Returns: undefined };
      probar_telegram: { Args: Record<string, never>; Returns: boolean };
      telegram_procesar: {
        Args: { p_secreto: string; p_update: Json };
        Returns: string;
      };
      telegram_preparar_archivo: {
        Args: { p_secreto: string; p_update: Json };
        Returns: Json;
      };
      telegram_confirmar_foto: {
        Args: { p_secreto: string; p_ruta: string; p_ok: boolean };
        Returns: undefined;
      };
      reemplazar_relaciones_ejercicio: {
        Args: {
          p_ejercicio_id: string;
          p_musculos: { id: string; rol: string }[];
          p_equipos: string[];
        };
        Returns: undefined;
      };
      crear_enlace_acceso_alumno: {
        Args: { p_alumno_id: string };
        Returns: string;
      };
      vincular_alumno: { Args: { p_token: string }; Returns: string };
      eliminar_alumno: {
        Args: { p_alumno_id: string; p_solo_comprobar?: boolean };
        Returns: { organizacion_id: string; rutas: string[] };
      };
      mi_plan_de_hoy: { Args: Record<string, never>; Returns: MiPlanHoy[] };
      mis_cuotas: { Args: Record<string, never>; Returns: MiCuota[] };
      registrar_pago_cuota: {
        Args: {
          p_cuota_id: string;
          p_metodo?: string | null;
          p_siguiente?: boolean;
        };
        Returns: string | null;
      };
      empezar_mi_entreno: { Args: { p_alumno_id: string }; Returns: string };
      mi_entreno: { Args: { p_sesion_id: string }; Returns: MiEntreno };
      guardar_mi_entreno: {
        Args: {
          p_sesion_id: string;
          p_series: {
            id: string;
            peso: number | null;
            repeticiones: number | null;
            completada: boolean;
          }[];
          p_terminar?: boolean;
          p_rpe?: number | null;
          p_comentario?: string | null;
        };
        Returns: undefined;
      };
      mi_revision_semanal: {
        Args: { p_alumno_id: string };
        Returns: MiRevisionSemanal;
      };
      guardar_mi_revision: {
        Args: {
          p_alumno_id: string;
          p_sueno: number;
          p_alimentacion: number;
          p_energia: number;
          p_peso_kg?: number | null;
          p_comentario?: string | null;
        };
        Returns: undefined;
      };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};
