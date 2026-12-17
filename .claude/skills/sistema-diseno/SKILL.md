---
name: sistema-diseno
description: Sistema de diseño "tiza y hierro" de Blister (hierro cálido o papel, texto tiza, un solo color de señal naranja, cartel condensado Big Shoulders, rótulos y cifras en mono, esquinas casi rectas, reglas de planilla en vez de sombras) y reglas de UI/UX (tokens, tipografía, componentes, movimiento, estados vacíos, accesibilidad, responsive, tono). Úsalo al crear o modificar cualquier interfaz, o para revisar si una pantalla está bien resuelta.
---

# Sistema de diseño: tiza y hierro

**La planilla de un entrenador de fuerza.** Hierro cálido casi negro (o papel de planilla, en claro), texto color tiza, **reglas de 1 px en lugar de sombras**, y **un único color de señal: el naranja de la cinta de agarre**, reservado a la acción principal y a lo que pasa *ahora*. Los títulos son carteles de gimnasio (Big Shoulders condensada a 800); los rótulos y los números, la letra mono de una planilla (series, kilos, horas). Esquinas casi rectas: placas y cinta, no píldoras.

Lo que **no** es Blister (y hace que una pantalla "parezca hecha por IA"): azul/violeta sobre azul marino, todo en píldora, sombras suaves, degradados de resplandor, rejillas bento de iconos en círculos, rótulos en gris con la misma letra que el texto. Si una pantalla nueva se parece a una plantilla de SaaS, vuelve aquí.

## Tokens (src/app/globals.css)

Los nombres no cambiaron con la identidad anterior; cambiaron los valores. **Nunca hex sueltos** en componentes (salvo los fondos fijos del avatar, la marca `oscuro` y la banda naranja de la landing).

| Clase | Oscuro (por defecto) | Claro | Uso |
|---|---|---|---|
| `bg-fondo` | hierro `#121110` | papel `#f3f0e8` | lienzo: página, barra lateral, cajón |
| `bg-superficie` | `#1a1917` | `#fbfaf6` | hoja: tarjetas, diálogos, menús (`ring-1 ring-linea`) |
| `bg-hueso` | `#252320` | `#e9e5da` | lo interactivo/anidado: fondos de controles, cabeceras de tabla (`/50`), hover de filas (`/40`), fila activa, chips |
| `text-tinta` / `bg-tinta` | tiza `#f1ede4` | tinta `#171512` | texto principal; placa seleccionada (con `text-sobre-tinta`) |
| `text-grafito` | `#cdc7bb` | `#3b3731` | texto secundario fuerte: navegación, párrafos de apoyo |
| `text-tenue` | `#9d968a` | `#696358` | ayudas, metadatos, rótulos (AA en ambos) |
| `border-linea` / `ring-linea` | `#2c2a26` | `#e0dbcf` | **las reglas de la planilla**: filos y separadores |
| `border-linea-fuerte` | `#6f685e` | `#8c8578` | borde de campos y botón secundario (≥3:1) |
| `acento` | naranja señal `#ff5a1f` | `#e8470f` | **solo**: botón primario, lo activo (muesca), lo que pasa ahora (cita en curso, "Ahora"), el foco, la cinta. Nunca decorativo, nunca texto de párrafo, nunca dos rellenos naranja juntos |
| `text-sobre-acento` | tinta `#121110` | tinta | **el texto sobre el naranja es oscuro** (6:1), nunca blanco |
| `bg-panel` | `#25221e` | `#1c1a17` | celda protagonista (una por pantalla), siempre oscura, con `text-white` y `white/…` |
| `.tema-oscuro` | | | bloque siempre en hierro aunque la app esté en claro (hero de la landing, panel de acceso, franja oscura de la página pública) |
| `exito` / `aviso` / `peligro` | apagados | | solo estado, con marca + texto (nunca solo color). `peligro` es carmesí, distinto del naranja |

**Tema**: oscuro por defecto; `<html data-tema="claro">` fuerza el claro y `data-tema="sistema"` sigue al dispositivo (`components/comunes/selector-tema.tsx`). Revisa cada pantalla en los dos.

## Forma

| Token | Valor | Dónde |
|---|---|---|
| `rounded-[var(--radius-chip)]` | 4 px | chips, insignias, opciones de menú, sellos (✓) |
| `rounded-[var(--radius-control)]` | 6 px | botones, campos, segmentados, botones de icono, avatares, paginación |
| `rounded-[var(--radius-tarjeta)]` | 8 px | tarjetas, listas desplegables, estados vacíos, avatar grande |
| `rounded-[var(--radius-elevada)]` | 12 px | diálogos (y su hoja en móvil) |

- **`rounded-full` solo para**: puntos de estado de 6 px *redondos* que ya existan, y barras de progreso muy finas. Botones, chips, campos y avatares **no** son píldoras. Una pieza dentro de otra con `p-0.5`/`p-1` usa `rounded-[calc(var(--radius-control)-2px)]`.
- **Sin sombras de adorno**: la separación es una regla (`ring-1 ring-linea`, `border-linea`). `shadow-flotante` solo para lo que flota (menús, diálogos, barra de guardado). `shadow-filo` ya no pinta nada: no lo uses.
- Marcas de estado: cuadradas (`size-1.5 rounded-[1px]` o `size-1.5` sin radio), no círculos.

## Tipografía

Tres letras, autoalojadas con fontsource (`app/layout.tsx`):

| Familia | Clase | Uso |
|---|---|---|
| **Big Shoulders** (variable, eje óptico `opsz`) | `titulo-display`, `cifra-display`, `titulo-cartel`, `font-display` | títulos, cifras protagonistas, iniciales de avatar |
| **Schibsted Grotesk** | (por defecto, `font-sans`) | toda la interfaz: 400 texto, 500 `font-medium`, 600 `font-semibold` (botones, títulos de bloque). Ya no hay techo de 480: se puede usar 600 |
| **JetBrains Mono** | `etiqueta`, `cifra`, `font-mono` | rótulos y datos: columnas, KPI, migas, horas, kilos, series, conteos |

- **`titulo-display`** (800, caja normal): h1 de pantalla `text-[2.25rem] sm:text-[2.75rem] leading-[0.95]` (lo pone `Encabezado`); h2 de sección `text-[1.75rem]–[2rem] leading-none`; título de diálogo `text-[1.625rem] leading-none`; estado vacío `text-2xl`. La letra es condensada: **usa un paso más de tamaño** del que usarías con una sans normal, y `leading` entre 0.9 y 1.
- **`titulo-cartel`** (850, MAYÚSCULAS, `leading 0.86`): solo carteles de páginas públicas (landing, panel de acceso). Nunca dentro de la app.
- **`cifra-display`** (800, tabular, `leading 0.9`): el número protagonista de un KPI, marcador o resultado. `text-[2rem]`–`text-5xl`. La unidad al lado en `font-mono text-xs text-tenue` ("kg", "citas").
- **`etiqueta`**: mono 11 px, MAYÚSCULAS, tracking 0.06em, `text-tenue`. Rótulos de columna, KPI, migas, grupos del menú, cabeceras de tarjeta. Textos cortos (1–4 palabras): no la uses para frases.
- **`cifra`**: mono tabular (`slashed-zero`) para datos en línea: `52,5`, `7:30`, `3/6`, `21–40 de 82`. Sustituye a `tabular-nums` suelto en datos.
- `h1–h3` llevan `text-wrap: balance` y los párrafos `pretty` (globals).

## Componentes base (reutilízalos antes de crear otros)

- `components/ui/boton.tsx`: `primario` (naranja con texto tinta, **uno por vista**), `secundario` (contorno `linea-fuerte`), `fantasma`, `placa` (tinta sólida: destacar sin naranja cuando hay muchos elementos repetidos, p. ej. "el día que toca" en una lista de alumnos), `peligro`. 40 px de alto, 6 px de radio, `font-semibold`, presión `active:scale-[0.97]`. Ojo: no pongas `hidden` en un `Boton`/`EnlaceBoton` (su `inline-flex` gana): envuélvelo (`<span className="hidden sm:contents">`).
- `components/ui/campo.tsx`: `Campo`, `AreaTexto`, `Selector`, `claseControl` (caja de 6 px, fondo `fondo/40`, foco naranja con halo `ring-acento/20`) y `claseSelector`.
- `components/ui/tarjeta.tsx`: `Tarjeta` (superficie + `ring-linea`, 8 px; `discontinua` para zonas de riesgo: el filo normal es un `ring`, así que un `border-dashed` suelto no se pinta), `CabeceraTarjeta` (**rótulo mono en mayúsculas** + regla inferior), `EnlaceTarjeta` ("Ver todo ↗", la flecha se mueve 1 px al pasar), `Lista` (`divide-y divide-linea`), `Vacio` (rayado `trama` + borde discontinuo + título display), `claseSegmentado`/`claseSegmento` (caja hueso, la opción activa en placa tiza).
- `components/comunes/encabezado.tsx`: rótulo (`miga` con marca cuadrada naranja, o `volver`), h1 en display, descripción y acciones, **cerrado por una regla** (`border-b border-linea pb-6`). No añadas otra línea debajo.
- `components/comunes/navegacion.tsx`: barra lateral con grupos en `etiqueta`; el enlace activo es placa `bg-hueso` + **muesca** naranja (`.muesca`) al borde izquierdo. En móvil, barra inferior con una **lengüeta** naranja arriba de la pestaña activa y "Más" (cajón). Lo pegado abajo usa `bottom-[var(--alto-barra-inferior)]`; lo pegado arriba en móvil, bajo la cabecera, usa `top-[var(--alto-cabecera)] lg:top-0` (p. ej. el marcador del registro de series).
- `components/comunes/marca.tsx`: placa tiza con tres discos y la barra naranja + BLISTER en el cartel + "FITNESS" en mono. Es el único naranja decorativo.
- `components/comunes/planilla-ejemplo.tsx`: la planilla de una serie (ejemplo, `aria-hidden`), para la landing y el acceso.
- `components/ui/avatar.tsx` y `app/foto-perfil.tsx`: placa casi cuadrada, iniciales en el cartel sobre tinte cálido.
- `components/ui/insignia-estado.tsx`, `nivel-dificultad.tsx`: chip de 4 px, marca cuadrada + texto.
- `components/ui/menu.tsx` (`MenuAcciones`, `OpcionMenu`, `GrupoMenu`): hoja de superficie con filo, opciones con hover hueso. Las acciones secundarias de una fila van aquí.
- `components/ui/dialogo.tsx` (`lateral` para cajón), `dialogo-confirmar.tsx`, `aviso.tsx` (borde izquierdo de 3 px del color del estado), `esqueleto.tsx`, `paginacion.tsx`, `buscador-opciones.tsx`, `revela.tsx`.
- `app/(panel)/error.tsx`, `app/error.tsx`, `app/not-found.tsx`, `app/suspendido`: tarjeta con **franja de estado de 4 px arriba** (peligro/aviso), icono en placa tintada, título display. Repite ese patrón para cualquier pantalla de estado.
- Datos: `components/datos/barras-semana.tsx`, `linea-tendencia.tsx` (series en tinta, el último punto en naranja). Antes de crear otro gráfico, usa la skill `dataviz`.
- `components/anatomia/mapa-corporal.tsx` (skill `mapa-corporal`): la selección se pinta en tinta.
- `components/comunes/secciones.ts`: el menú. Toda sección nueva se registra aquí.

## Patrones de pantalla

- **Planilla, no bento de iconos.** Las pantallas se leen como hojas con reglas: cabecera con regla, tarjetas con filo, filas separadas por `divide-linea`, rótulos mono. Una rejilla de celdas (`grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4`) sigue valiendo para el panel y la ficha, pero con **una sola** celda `bg-panel` protagonista y sin iconos decorativos en círculos.
- **KPI**: `etiqueta` arriba, `cifra-display` grande, unidad en mono pequeña al lado, una línea de contexto en `text-xs text-tenue`. Cada cifra ayuda a decidir algo hoy.
- **Tablas/listas**: dentro de `Tarjeta`; cabecera de columnas en `etiqueta` sobre `bg-hueso/50`; filas `px-4 py-2.5` enteras clicables; datos en `cifra`; pie con el conteo. **Fila activa o "ahora"**: `muesca bg-hueso/60` (barra naranja al borde), no un fondo naranja. En una tabla, la `muesca` va en la **primera celda**, nunca en el `<tr>` (desplaza las columnas). En móvil se esconden columnas secundarias.
- **Filtros**: segmentado (`claseSegmentado`) o chips de 4–6 px como **enlaces** (`Link` con `aria-current`) que conservan los demás parámetros (`conParametros`). Nunca `type="submit" name=… value=…` dentro de `next/form`.
- **Listas largas**: paginadas de a 20 con `Paginacion`.
- **Estado vacío**: `Vacio` (rayado de piso de gimnasio). Distingue "no hay nada aún" de "ningún resultado con estos filtros".
- **Acciones destructivas**: al final, en `<Tarjeta discontinua>`, variante `peligro`, con confirmación que explique la consecuencia. Preferir archivar.
- **Pestañas de día** (constructor, plan): placa de 6 px con "D1" en mono, nombre y chip de conteo; la activa en **placa tiza**; el día que "le toca" lleva una **lengüeta** naranja arriba (lo que pasa ahora).
- **Estados de cita**: confirmada = placa tiza; programada = placa hueso con filo `linea-fuerte`; las marcas cuadradas repiten el código (hueca = por confirmar, llena = confirmada). El naranja queda solo para la cita en curso / "Ahora".
- **Muchos elementos repetidos**: si hay que destacar uno por fila en una lista larga, placa tiza (variante `placa`), no naranja: el naranja es uno por vista.
- **Drag & drop**: siempre con alternativa por botones dentro de `MenuAcciones`.
- **Formularios repetidos** (filas de series): columnas nombradas una vez en `etiqueta`, valores en `cifra`, etiquetas de fila `sr-only` en ancho.

## Iconos

`lucide-react`, trazo por defecto (2). Tamaños: `size-4` en botones y filas, `size-[17px]` en el menú, `size-5` en barras y estados. Siempre `aria-hidden` si acompañan texto; botones solo-icono con `aria-label` y caja de 32–40 px (`rounded-[var(--radius-control)]`). Nunca un icono dentro de un círculo de color como adorno; si necesita caja, placa `rounded-[var(--radius-control)] bg-superficie ring-1 ring-linea`.

## Movimiento

Tokens (globals.css → Tailwind) y sus pares en JS (`components/ui/movimiento.tsx`):

| Curva | Tailwind | Motion | Uso |
|---|---|---|---|
| salida `cubic-bezier(0.23,1,0.32,1)` | `ease-salida` | `CURVA_SALIDA` | entradas, salidas, respuesta a un toque (lo normal) |
| movimiento `cubic-bezier(0.77,0,0.175,1)` | `ease-movimiento` | `CURVA_MOVIMIENTO` | algo en pantalla que se desplaza (indicadores, barras) |
| cajón `cubic-bezier(0.32,0.72,0,1)` | `ease-cajon` | `CURVA_CAJON` | cajones y hojas |

**Principio: el movimiento es de gimnasio, no de escenario.** Seco, rápido, físico. En la app casi nada se mueve; en las páginas públicas hay **una** entrada y **un** momento por página.

- **Nunca** `ease-in`, `transition-all` ni `scale(0)`. Solo `transform`/`opacity` (y `clip-path`/`filter: blur` con mesura); alto solo en `<details class="plegable">`.
- **Duraciones**: toque 120–160 ms, cambio de estado 180–250 ms, diálogos y cajones 260–320 ms. Solo las entradas de portada pasan de 300 ms.
- **Presión**: todo lo pulsable `active:scale-[0.97]` (botones de icono `0.94`). Ya viene en `Boton`, `claseSegmento`, `MenuAcciones`, `Dialogo`.
- **Hover**: color y fondo; flechas `group-hover:translate-x-0.5`. El `hover:` de Tailwind v4 ya solo aplica con puntero (no se queda pegado en el móvil).
- **Nada se anima en lo que se usa cientos de veces** (navegación, atajos, escribir, filas de tabla, menús ⋯ salvo su aparición de 160 ms). Nunca escalones (stagger) en menús, listas de la app ni pestañas.
- **Cambio de texto de estado** (Guardar → Guardando… → Guardado): fundido con 2–3 px de desenfoque (`TextoCambiante` en el editor).
- **Selección deslizante**: en controles de dos opciones, una placa absoluta que se traslada (`translate-x-full`, 300 ms `ease-salida`).
- **Entradas de portada** (CSS, compositor, una vez al cargar): `.entra` (sube y aparece), `.entra-linea > span` (cada línea del título sube desde su máscara), `.entra-foto`, `.entra-sello` (una marca cae en su sitio desde 1.35×), `.entra-trazo` (una barra se dibuja), y **`.cinta`** (la palabra clave del cartel: el fondo naranja se pega de izquierda a derecha, `--cinta-retraso`). Retraso en `--entra-retraso` con **huecos que se acortan** (60, 140, 320, 400 ms…), nunca uniformes.
- **Revelado al llegar a la pantalla**: `<Revela>` + `.rv`/`.rv-trazo`/`.rv-sello` con `--rv-retraso`. **Solo para el momento de la página** (la planilla que se tacha en la landing, las secciones de la página pública), nunca cada tarjeta por su cuenta ni dentro de la app.
- **Reducido**: `MotionConfig reducedMotion="user"`; las clases CSS de entrada y la cinta se apagan en la media query y todo queda visible; `Revela` no esconde nada. Los bucles usan `useBucle()`.

### Coreografías existentes (cópialas, no inventes otras)

| Dónde | Pieza principal | Apoyo | Total |
|---|---|---|---|
| Landing, hero | título línea a línea (60, 140 ms) → cinta en "página" (560 ms) | texto 320, botones 400, agenda 460 ms (sube 24 px) | ~1,2 s, una vez |
| Landing, "La sesión" | filas de la planilla (0, 70, 125, 170 ms) | ✓ de cada fila 140 ms después de su fila; barra de volumen al final | al entrar en pantalla |
| Acceso (ingresar/registro) | planilla con `entrada="carga"` (base 250 ms) | cinta en "anotada" (500 ms) | una vez |
| Página pública | ver `pagina-publica/portada.tsx` (`ENTRADA`) y `rv(i)` en `secciones.tsx` | | |

## Responsive

- Diseña primero a 390 px. Rejillas que se apilan, `flex-wrap` en barras de acciones, `min-w-0` + `truncate` en textos largos. Los títulos display con `clamp()` en páginas públicas.
- Tablas anchas dentro de `overflow-x-auto`; vistas densas con versión móvil propia.
- Paneles laterales: `lg:sticky lg:top-8` en escritorio, apilados en móvil.
- Áreas táctiles ≥ 44 px en el móvil (`tactil` para controles compactos).

## Accesibilidad (mínimos)

- Cada `section` con `aria-labelledby` a su `h2`. Un solo `h1` por página (lo pone `Encabezado`).
- Contraste comprobado: tiza/tenue sobre hierro y papel ≥ 4.5; `linea-fuerte` ≥ 3; tinta sobre naranja 6:1 (oscuro) y 4.6:1 (claro). El naranja **no** es texto de párrafo.
- Foco visible: `outline 2px acento` con 2 px de separación (global). No lo quites.
- Estados con `aria-pressed`/`aria-checked`/`aria-current`, no solo color. Mensajes asíncronos con `role="status"`; errores con `role="alert"`.
- Todo lo que se hace con ratón se puede hacer con teclado.

## Tono del texto

- Español neutro de Colombia, tuteo, frases cortas y concretas: "Registra el primero para empezar a planificar su entrenamiento."
- Habla del dominio del entrenador (alumno, sesión, plan, serie), nunca de la técnica.
- Fechas y números con `src/lib/formato.ts` (`fechaCorta`, `hora`, `numero`), nunca `toLocaleString` suelto.
- Sin estadísticas de vanidad ni datos inventados en la interfaz real.

## Pendiente para la fase 2 (pantallas internas)

Las pantallas internas heredan tokens, letras, botones, campos, tarjetas, encabezado y menú, pero aún tienen clases de la identidad anterior. Al pasar por una:

1. `rounded-full` → `rounded-[var(--radius-control)]` (controles), `rounded-[var(--radius-chip)]` (chips/insignias), `rounded-[var(--radius-tarjeta)]` (cajas). Los puntos de estado, cuadrados.
2. `rounded-2xl`/`rounded-xl` en cajas → tokens de radio.
3. `tabular-nums` en datos → `cifra`; números grandes → `cifra-display`.
4. Títulos `titulo-display text-xl` → un paso más grande y `leading-none` (la letra es condensada).
5. Iconos decorativos en círculos de color → quitar o placa con filo.
6. Fila "en curso"/seleccionada → `muesca bg-hueso/60`.
7. `shadow-filo` → quitar.
