import { describe, expect, it } from "vitest";
import {
  COLORES,
  DISENO_INICIAL,
  ORDEN_RECOMENDADO,
  contraste,
  contrasteBajo,
  enlaceWhatsapp,
  listaCertificaciones,
  nombrePublico,
  normalizarDiseno,
  textoSobre,
} from "@/lib/pagina-publica/contenido";
import { esquemaContenido, type EntradaContenido } from "@/lib/pagina-publica/validacion";

describe("normalizarDiseno", () => {
  it("sin nada guardado devuelve el diseño inicial", () => {
    for (const vacio of [null, undefined, "texto", 3, [], {}]) {
      expect(normalizarDiseno(vacio)).toEqual(DISENO_INICIAL);
    }
  });

  it("respeta el orden, la visibilidad y el ancho guardados", () => {
    const d = normalizarDiseno({
      secciones: [
        { id: "sobre", visible: false, ancho: "mitad" },
        { id: "contacto", visible: true },
        { id: "metodos", visible: true, ancho: "mitad" },
        { id: "testimonios" },
        { id: "equipo", visible: true },
      ],
    });
    expect(d.secciones).toEqual([
      { id: "sobre", visible: false, ancho: "mitad" },
      { id: "contacto", visible: true, ancho: "completo" },
      { id: "metodos", visible: true, ancho: "mitad" },
      { id: "testimonios", visible: true, ancho: "completo" },
      { id: "equipo", visible: true, ancho: "completo" },
    ]);
  });

  it("quita secciones repetidas o desconocidas y añade las que faltan antes del formulario", () => {
    const d = normalizarDiseno({
      secciones: [{ id: "sobre" }, { id: "sobre", visible: false }, { id: "galeria" }, { id: "contacto" }, null, 7],
    });
    const ids = d.secciones.map((s) => s.id);
    expect(ids).toHaveLength(ORDEN_RECOMENDADO.length);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids[0]).toBe("sobre");
    expect(ids.at(-1)).toBe("contacto");
    expect(d.secciones[0].visible).toBe(true); // gana la primera aparición
  });

  it("sin formulario guardado, lo pone al final", () => {
    const d = normalizarDiseno({ secciones: [{ id: "equipo" }] });
    expect(d.secciones.map((s) => s.id)).toEqual(["equipo", "testimonios", "metodos", "sobre", "contacto"]);
  });

  it("valida acento, portada, fondo y botón", () => {
    expect(normalizarDiseno({ acento: "#ABCDEF" }).acento).toBe("#abcdef");
    expect(normalizarDiseno({ acento: "red" }).acento).toBe(DISENO_INICIAL.acento);
    expect(normalizarDiseno({ acento: "#abc" }).acento).toBe(DISENO_INICIAL.acento);
    expect(normalizarDiseno({ portada: "revista" }).portada).toBe("revista");
    expect(normalizarDiseno({ portada: "inventada" }).portada).toBe(DISENO_INICIAL.portada);
    expect(normalizarDiseno({ fondo: "color" }).fondo).toBe("color");
    expect(normalizarDiseno({ fondo: "neón" }).fondo).toBe(DISENO_INICIAL.fondo);
    expect(normalizarDiseno({ boton: "   " }).boton).toBe(DISENO_INICIAL.boton);
    expect(normalizarDiseno({ boton: "  Agenda  " }).boton).toBe("Agenda");
    expect(normalizarDiseno({ boton: "x".repeat(50) }).boton).toHaveLength(30);
  });

  it("traduce los estilos de portada de la versión anterior", () => {
    expect(normalizarDiseno({ portada: "dividida" }).portada).toBe("izquierda");
    expect(normalizarDiseno({ portada: "fondo" }).portada).toBe("abajo");
  });

  it("su resultado siempre pasa la validación del editor", () => {
    const d = normalizarDiseno({ secciones: [{ id: "sobre", ancho: "raro" }], acento: 12, portada: "dividida" });
    const r = esquemaContenido.shape.diseno.safeParse(d);
    expect(r.success).toBe(true);
  });
});

describe("colores y contraste", () => {
  it("contraste WCAG de referencia", () => {
    expect(contraste("#000000", "#ffffff")).toBeCloseTo(21, 5);
    expect(contraste("#ffffff", "#ffffff")).toBeCloseTo(1, 5);
    expect(contraste("#777777", "#ffffff")).toBeCloseTo(contraste("#ffffff", "#777777"), 10);
  });

  it("textoSobre elige el texto con más contraste y la paleta se lee sobre los fondos", () => {
    for (const { valor, nombre } of COLORES) {
      const texto = textoSobre(valor);
      const otro = texto === "#ffffff" ? "#121110" : "#ffffff";
      expect(contraste(valor, texto), nombre).toBeGreaterThanOrEqual(contraste(valor, otro));
      // 3:1 es el mínimo WCAG para texto grande o en negrita (el de los botones).
      expect(contraste(valor, texto), nombre).toBeGreaterThanOrEqual(3);
      expect(contrasteBajo(valor), nombre).toBe(false);
    }
  });

  it("sobre un color claro el texto va oscuro", () => {
    expect(textoSobre("#ffe066")).toBe("#121110");
  });
});

describe("utilidades de la página pública", () => {
  it("enlaceWhatsapp: celular colombiano de 10 dígitos recibe +57", () => {
    expect(enlaceWhatsapp("300 123 4567")).toBe("https://wa.me/573001234567");
    expect(enlaceWhatsapp("+57 (300) 123-4567")).toBe("https://wa.me/573001234567");
    expect(enlaceWhatsapp("+34 600 111 222")).toBe("https://wa.me/34600111222");
  });

  it("listaCertificaciones separa por comas, punto y coma o líneas", () => {
    expect(listaCertificaciones("NSCA, Fisioterapeuta;\n  Nutrición deportiva \n\n")).toEqual([
      "NSCA",
      "Fisioterapeuta",
      "Nutrición deportiva",
    ]);
    expect(listaCertificaciones(null)).toEqual([]);
  });

  it("nombrePublico usa el entrenador principal y nunca el nombre del espacio", () => {
    expect(nombrePublico([{ nombres: "Ana", apellidos: "Ruiz" }, { nombres: "Beto", apellidos: "" }])).toBe("Ana Ruiz");
    expect(nombrePublico([{ nombres: " ", apellidos: "" }])).toBe("Entrenamiento personal");
    expect(nombrePublico([])).toBe("Entrenamiento personal");
  });
});

describe("esquemaContenido (editor de la página pública)", () => {
  const base: EntradaContenido = {
    pagina_publica: true,
    slug: "ana-ruiz",
    titular: "",
    presentacion: "",
    foto_ruta: null,
    metodos: [],
    modalidad: null,
    ubicacion: "",
    experiencia_anos: null,
    certificaciones: "",
    instagram: "",
    whatsapp: "",
    testimonios: [],
    respuesta_horas: null,
    oferta_inicial: "",
    diseno: DISENO_INICIAL,
  };

  it("acepta lo mínimo y convierte los textos vacíos en null", () => {
    const r = esquemaContenido.parse(base);
    expect(r.titular).toBeNull();
    expect(r.instagram).toBeNull();
    expect(r.whatsapp).toBeNull();
  });

  it("normaliza el slug a minúsculas y rechaza formatos que la base no acepta", () => {
    expect(esquemaContenido.parse({ ...base, slug: "  Ana-Ruiz " }).slug).toBe("ana-ruiz");
    for (const slug of ["ab", "con espacio", "tildé", "-inicio", "fin-", "doble--guion", "x".repeat(41)]) {
      expect(esquemaContenido.safeParse({ ...base, slug }).success, slug).toBe(false);
    }
  });

  it("instagram sin @ y whatsapp sin separadores (como exigen los checks de la base)", () => {
    const r = esquemaContenido.parse({ ...base, instagram: "@ana.fit", whatsapp: "+57 (300) 123-4567" });
    expect(r.instagram).toBe("ana.fit");
    expect(r.whatsapp).toBe("+573001234567");
    expect(esquemaContenido.safeParse({ ...base, instagram: "https://instagram.com/ana" }).success).toBe(false);
    expect(esquemaContenido.safeParse({ ...base, whatsapp: "123" }).success).toBe(false);
  });

  it("limita métodos, testimonios, horas de respuesta y años de experiencia", () => {
    const metodo = { titulo: "Fuerza", descripcion: "" };
    const testimonio = { nombre: "Laura", texto: "Genial", resultado: "" };
    expect(esquemaContenido.safeParse({ ...base, metodos: Array(6).fill(metodo) }).success).toBe(true);
    expect(esquemaContenido.safeParse({ ...base, metodos: Array(7).fill(metodo) }).success).toBe(false);
    expect(esquemaContenido.safeParse({ ...base, testimonios: Array(7).fill(testimonio) }).success).toBe(false);
    expect(esquemaContenido.safeParse({ ...base, respuesta_horas: 24 }).success).toBe(true);
    expect(esquemaContenido.safeParse({ ...base, respuesta_horas: 5 }).success).toBe(false);
    expect(esquemaContenido.safeParse({ ...base, experiencia_anos: 61 }).success).toBe(false);
    expect(esquemaContenido.safeParse({ ...base, experiencia_anos: 2.5 }).success).toBe(false);
  });

  it("rechaza un diseño con color o sección inválidos", () => {
    expect(esquemaContenido.safeParse({ ...base, diseno: { ...DISENO_INICIAL, acento: "rojo" } }).success).toBe(false);
    expect(
      esquemaContenido.safeParse({
        ...base,
        diseno: { ...DISENO_INICIAL, secciones: [{ id: "galeria", visible: true, ancho: "completo" }] },
      }).success,
    ).toBe(false);
  });

  // Regresión (corregido el 2026-12-06): la base limita `testimonios` a 3000 BYTES de jsonb
  // (octet_length) y el editor deja 6 × (40 + 300 + 60) CARACTERES. Con tildes, ñ o emojis, una
  // entrada que el editor da por buena la rechaza el check `organizaciones_testimonios_lista`.
  it("lo que el editor acepta en testimonios cabe en el límite de la base (3000 bytes)", () => {
    const testimonio = { nombre: "ñ".repeat(40), texto: "ó".repeat(300), resultado: "é".repeat(60) };
    // Seis testimonios al máximo con tildes no caben: el editor los rechaza con un mensaje.
    expect(esquemaContenido.safeParse({ ...base, testimonios: Array(6).fill(testimonio) }).success).toBe(false);
    // Lo que sí acepta, cabe.
    const r = esquemaContenido.parse({ ...base, testimonios: Array(3).fill(testimonio) });
    // jsonb::text usa ", " y ": " como separadores.
    const comoJsonb = JSON.stringify(r.testimonios).replaceAll('","', '", "').replaceAll('":"', '": "');
    expect(new TextEncoder().encode(comoJsonb).length).toBeLessThanOrEqual(3000);
  });
});
