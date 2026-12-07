// Corre las migraciones y los tests pgTAP de supabase/tests/database en un PostgreSQL LOCAL
// desechable (sin Docker). Nunca se conecta a Supabase: crea un clúster temporal con initdb,
// lo arranca en un puerto propio, aplica tests/db-local/supabase-simulado.sql + pgTAP + las
// migraciones, ejecuta cada test y lo apaga y borra al terminar.
//
// Uso: npm run test:db           (PG_BIN=<carpeta bin de PostgreSQL> si no está en la ruta por defecto)
// Variables: PG_BIN, PG_PUERTO (54329), PGTAP_SQL (ruta a un pgtap.sql ya descargado).

import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const RAIZ = resolve(import.meta.dirname, "..", "..");
const MIGRACIONES = join(RAIZ, "supabase", "migrations");
const TESTS = join(RAIZ, "supabase", "tests", "database");
const SIMULADO = join(RAIZ, "tests", "db-local", "supabase-simulado.sql");
const PUERTO = process.env.PG_PUERTO ?? "54329";
const VERSION_PGTAP = "1.3.3";

function binario(nombre) {
  const candidatos = [
    process.env.PG_BIN,
    "C:\\Program Files\\PostgreSQL\\18\\bin",
    "C:\\Program Files\\PostgreSQL\\17\\bin",
    "C:\\Program Files\\PostgreSQL\\16\\bin",
    "/usr/lib/postgresql/17/bin",
    "/usr/lib/postgresql/16/bin",
    "/opt/homebrew/bin",
    "/usr/local/bin",
  ].filter(Boolean);
  for (const carpeta of candidatos) {
    for (const archivo of [nombre, `${nombre}.exe`]) {
      const ruta = join(carpeta, archivo);
      if (existsSync(ruta)) return ruta;
    }
  }
  return nombre; // que lo encuentre el PATH
}

function correr(cmd, args, opciones = {}) {
  const r = spawnSync(binario(cmd), args, { encoding: "utf8", ...opciones });
  if (r.error) throw r.error;
  return r;
}

async function pgtap() {
  if (process.env.PGTAP_SQL) return readFileSync(process.env.PGTAP_SQL, "utf8");
  const cache = join(tmpdir(), `blister-pgtap-${VERSION_PGTAP}.sql`);
  if (!existsSync(cache)) {
    const url = `https://raw.githubusercontent.com/theory/pgtap/v${VERSION_PGTAP}/sql/pgtap.sql.in`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`No se pudo descargar pgTAP (${res.status}) de ${url}`);
    const sql = (await res.text()).replaceAll("__OS__", process.platform).replaceAll("__VERSION__", VERSION_PGTAP.split(".").slice(0, 2).join("."));
    writeFileSync(cache, sql);
  }
  return readFileSync(cache, "utf8");
}

/** Lo que Supabase trae y aquí ya está simulado (o sobra fuera de una transacción de test). */
const adaptarMigracion = (sql) =>
  sql.replace(/create extension if not exists (pg_net|pg_cron)[^;]*;/gi, "-- (simulado) $&");
const adaptarTest = (sql) => sql.replace(/create extension if not exists pgtap[^;]*;/gi, "-- (pgTAP ya cargado)");

function psql(sql, { base = "blister", tuplas = false, transaccion = false } = {}) {
  const args = ["-X", "-q", "-v", "ON_ERROR_STOP=1", "-h", "localhost", "-p", PUERTO, "-U", "postgres", "-d", base];
  if (tuplas) args.push("-t", "-A");
  // Como `supabase db push`: cada migración en su propia transacción (las tablas temporales "on commit drop" lo necesitan).
  if (transaccion) args.push("--single-transaction");
  return correr("psql", args, { input: sql, env: { ...process.env, PGPASSWORD: "", PGCLIENTENCODING: "UTF8" } });
}

async function main() {
  const datos = mkdtempSync(join(tmpdir(), "blister-pg-"));
  let arrancado = false;
  let fallos = 0;
  try {
    const init = correr("initdb", ["-D", datos, "-U", "postgres", "-A", "trust", "-E", "UTF8", "--no-locale"]);
    if (init.status !== 0) throw new Error(`initdb falló:\n${init.stderr}`);
    // stdio "ignore": el servidor hereda los descriptores y, con tuberías, spawnSync no volvería nunca.
    // Fuera de Windows, el socket va dentro del clúster temporal: el predeterminado de Debian/Ubuntu
    // (/var/run/postgresql) es del usuario postgres y, sin permiso, el servidor no arranca (pasa en CI).
    const socket = process.platform === "win32" ? "" : ` -k ${datos}`;
    const registro = join(datos, "registro.log");
    const inicio = correr("pg_ctl", ["-D", datos, "-l", registro, "-o", `-p ${PUERTO} -c listen_addresses=localhost${socket}`, "-w", "start"], { stdio: "ignore" });
    if (inicio.status !== 0) {
      // El motivo real está en el registro del servidor: se muestra para no tener que ir a buscarlo.
      const detalle = existsSync(registro) ? readFileSync(registro, "utf8").trim().split("\n").slice(-15).join("\n") : "(sin registro)";
      throw new Error(`pg_ctl start falló:\n${detalle}`);
    }
    arrancado = true;

    const crear = psql("create database blister;", { base: "postgres" });
    if (crear.status !== 0) throw new Error(crear.stderr);

    const pasos = [
      ["supabase-simulado.sql", readFileSync(SIMULADO, "utf8")],
      ["pgTAP", `set search_path = extensions;\n${await pgtap()}\nreset search_path;\n` +
        "grant usage on schema extensions to anon, authenticated, service_role;\n" +
        "grant execute on all functions in schema extensions to anon, authenticated, service_role;\n" +
        "alter database blister set search_path = \"$user\", public, extensions;\n"],
      ...readdirSync(MIGRACIONES).filter((f) => f.endsWith(".sql")).sort()
        .map((f) => [f, adaptarMigracion(readFileSync(join(MIGRACIONES, f), "utf8"))]),
    ];
    for (const [nombre, sql] of pasos) {
      const r = psql(sql, { transaccion: true });
      if (r.status !== 0) throw new Error(`Falló al aplicar ${nombre}:\n${r.stderr}`);
    }
    console.log(`Base local lista (${pasos.length - 2} migraciones).\n`);

    for (const archivo of readdirSync(TESTS).filter((f) => f.endsWith(".sql")).sort()) {
      const r = psql(adaptarTest(readFileSync(join(TESTS, archivo), "utf8")), { tuplas: true });
      const lineas = r.stdout.split(/\r?\n/).filter(Boolean);
      const malos = lineas.filter((l) => l.startsWith("not ok"));
      const plan = lineas.find((l) => /^1\.\.\d+/.test(l));
      const buenos = lineas.filter((l) => /^ok \d+/.test(l)).length;
      const esperado = plan ? Number(plan.split("..")[1]) : NaN;
      const ok = r.status === 0 && malos.length === 0 && buenos === esperado;
      console.log(`${ok ? "✔" : "✘"} ${archivo}: ${buenos}/${Number.isNaN(esperado) ? "?" : esperado} ok`);
      if (!ok) {
        fallos++;
        const detalle = lineas.filter((l) => l.startsWith("not ok") || l.startsWith("#"));
        if (detalle.length) console.log(detalle.map((l) => `    ${l}`).join("\n"));
        if (r.stderr.trim()) console.log(`    ${r.stderr.trim().replaceAll("\n", "\n    ")}`);
      } else if (process.env.DETALLE) {
        console.log(lineas.map((l) => `    ${l}`).join("\n"));
      }
    }
  } finally {
    if (arrancado) correr("pg_ctl", ["-D", datos, "-m", "fast", "-w", "stop"]);
    rmSync(datos, { recursive: true, force: true });
  }
  if (fallos) {
    console.error(`\n${fallos} archivo(s) de tests con fallos.`);
    process.exit(1);
  }
  console.log("\nTodos los tests de base de datos pasaron.");
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
