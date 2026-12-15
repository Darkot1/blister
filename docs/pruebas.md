# Pruebas

Tres niveles. Ninguno escribe en la base de producción (`xxhynsflkytaielhtnpn`).

| Nivel | Qué prueba | Comando | Dónde corre |
| --- | --- | --- | --- |
| Base de datos (pgTAP) | Aislamiento entre organizaciones (RLS), acceso de `anon`, RPC públicas, reglas de seguridad | `npm run test:db` o `npm run test:db:supabase` | PostgreSQL local desechable / Supabase local (Docker) |
| Unitarios (Vitest) | Lógica pura de `src/lib` | `npm test` | Node |
| E2E (Playwright) | Smoke de solo lectura y flujo del MVP | `npm run test:e2e:smoke` / `npm run test:e2e` | Navegador |

## 1. Base de datos: `supabase/tests/database/*.test.sql`

- `01_aislamiento_organizaciones` — dos entrenadores (espacios A y B) con alumno, condición, nota, medición, foto, objetivo, plantilla, plan (día, bloque, ejercicio), sesión (ejercicio, serie), cita, solicitud y junta. Comprueba que A ve lo suyo y **no** ve, edita, borra ni crea nada en B, que no puede mover lo suyo hacia B, ni ver el espacio, el perfil, los miembros, la auditoría o los archivos de storage de B. También comprueba las RPC con datos de otro espacio: `historial_progreso_alumno`, `aceptar_solicitud`, `asignar_plantilla`, `iniciar_sesion_desde_plan`, `activar_plan`, `guardar_plan`, `rellenar_sesion_desde_dia` y `reemplazar_relaciones_ejercicio`.
- `02_anon_y_rpc_publicas` — `anon` no lee ninguna fila de ninguna tabla o vista de `public` ni archivos privados. `pagina_publica` y `paginas_publicas` solo exponen páginas encendidas de espacios activos y campos públicos. `enviar_solicitud_web` exige el secreto de Vault y valida los datos. Las RPC del webhook de Telegram no hacen nada sin su secreto. Las RPC internas no se pueden llamar.
- `03_estructura_seguridad` — reglas que valen también para lo que se añada: RLS activado en todas las tablas, ninguna política para `anon` o `PUBLIC`, vistas `security_invoker`, `search_path` fijo en las funciones `security definer`, y `anon` solo ejecuta las funciones `security definer` de una lista blanca. Si creas una RPC pública nueva, añádela a esa lista a propósito.
- `04_ficha_ingreso` — solo el equipo del alumno genera el enlace de ingreso y en la base queda solo el hash del token. `ver_ingreso_web` y `completar_ingreso_web` exigen el secreto de Vault, validan las respuestas, exigen las dos autorizaciones obligatorias y, si el alumno es menor, el nombre y parentesco del acudiente. Las constancias (`aceptaciones_alumno`, `cuestionarios_salud`) no se pueden editar ni borrar desde la API.
- `05_vista_alumno` — la cuenta de alumno no recibe espacio propio; solo el equipo genera el enlace de acceso y el token no queda en la base; el equipo no puede apuntar un alumno a la cuenta de otra persona; el enlace sirve una vez; el alumno ve solo su plan (con el día de hoy) y no lee las tablas.

Todo pasa dentro de `begin … rollback`: no queda nada en la base.

### Opción A, la de referencia: Supabase local (Docker)

```bash
supabase start          # requiere Docker y el CLI de Supabase
npm run test:db:supabase   # = supabase test db
```

### Opción B, sin Docker: PostgreSQL local desechable

```bash
npm run test:db         # node tests/db-local/ejecutar.mjs
```

Necesita PostgreSQL 16 o posterior instalado (busca `C:\Program Files\PostgreSQL\<versión>\bin`; si está en otro sitio, usa `PG_BIN=<carpeta bin>`). El script:

1. crea un clúster temporal con `initdb` en la carpeta temporal del sistema y lo arranca en el puerto 54329 (`PG_PUERTO`);
2. carga `tests/db-local/supabase-simulado.sql`: roles `anon`/`authenticated`/`service_role`, **los privilegios por defecto de Supabase** (todo lo nuevo de `public` se concede a `anon`), `auth.users`/`auth.uid()`, `storage`, `vault`, y `net`/`cron` sin efecto;
3. descarga pgTAP 1.3.3 la primera vez (o usa `PGTAP_SQL=<ruta>`), aplica todas las migraciones, cada una en su transacción, y corre los tests;
4. apaga y borra el clúster.

Con `DETALLE=1` muestra todas las líneas TAP. Es una aproximación: si algo difiere, manda `supabase test db`.

## 2. Unitarios: `tests/unit/*.test.ts`

```bash
npm test             # una vez
npm run test:watch   # en modo observación
```

Cubren `pagina-publica/contenido.ts` (`normalizarDiseno`, contraste, WhatsApp…), `pagina-publica/validacion.ts`, `entrenamiento/prescripcion.ts`, 1RM y libras (`entrenamiento/sesiones.ts`), `calendario.ts`, `formato.ts`, `ejercicios/ranking.ts`, `ejercicios/equipamiento.ts`, `rutas.ts` (redirecciones abiertas) y los esquemas Zod de `validaciones/`. `server-only` se sustituye por un módulo vacío (`vitest.config.mts`) y la zona horaria es UTC.

Los tests marcados con `it.fails` documentan **bugs conocidos sin corregir**: la suite pasa mientras el bug exista. Cuando se corrija, el test empezará a fallar: quítale el `.fails`.

## 3. E2E: `tests/e2e/`

La primera vez: `npx playwright install chromium`.

### Smoke (solo lectura)

```bash
npm run dev                  # en otra terminal
npm run test:e2e:smoke       # E2E_BASE_URL=http://localhost:3000 por defecto
```

Abre `/`, `/e/<slug>` (`E2E_SLUG_PUBLICO`, por defecto `u-blisteradmin`), una página inexistente, `/ingresar` y una ruta privada sin sesión. No envía formularios, así que se puede correr con el `.env.local` normal.

### Flujo del MVP (escribe datos)

Recorre la "Definition of Done" de `docs/hoja-de-ruta.md`: ingresar, crear alumno con objetivo, elegir músculo, añadir sugerido, crear y guardar rutina, asignarla, agendar, registrar la sesión, medición y progreso. **Solo contra una base local o de pruebas**:

```bash
supabase start
# Crea un usuario de prueba en esa base (Studio local → Authentication) y luego:
E2E_SUPABASE_URL=http://127.0.0.1:54321 \
E2E_SUPABASE_KEY=<publishable/anon key local> \
E2E_CORREO=entrenador@prueba.test E2E_CLAVE=<clave> \
npm run test:e2e
```

`playwright.config.ts` levanta su propio `next dev --port 3100` con esas variables, que mandan sobre `.env.local`. Detén antes tu `next dev` del mismo directorio. Si `E2E_SUPABASE_URL` es la de producción, se niega a arrancar. Sin `E2E_SUPABASE_URL` el proyecto `flujo` ni existe.

> El flujo aún no se ha ejecutado contra un Supabase local. Si un selector no coincide con la UI, ajústalo en `tests/e2e/flujo-mvp.spec.ts`.

## Bugs conocidos que documentan los tests

1. **Testimonios: el editor deja más de lo que admite la base.** La app permite 6 × (40 + 300 + 60) caracteres. El check `organizaciones_testimonios_lista` limita a 3000 *bytes* (`octet_length`). Con tildes, ñ o emojis cerca del máximo, la base rechaza lo que el editor dio por bueno. (`tests/unit/pagina-publica.test.ts`)
2. **`tipo_objetivo` acepta "constructor", "toString"…** `validaciones/rutina.ts` usa `v in ETIQUETA_TIPO_OBJETIVO`, que también es verdadero con las propiedades heredadas de `Object.prototype`. `planes` y `plantillas` no tienen check en esa columna. (`tests/unit/validaciones.test.ts`)
3. **`fechaCorta("AAAA-MM-DD")` depende de la zona del equipo.** Construye `new Date("…T12:00:00")` en la hora local. En UTC+8 o más (un navegador en Asia u Oceanía) muestra el día anterior. (`tests/unit/fechas.test.ts`)
