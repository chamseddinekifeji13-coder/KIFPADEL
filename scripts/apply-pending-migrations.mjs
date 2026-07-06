/**
 * Applique les migrations SQL locales non encore enregistrées sur Supabase prod.
 * Usage: node scripts/apply-pending-migrations.mjs
 * Lit POSTGRES_URL_NON_POOLING depuis .env.vercel.prod (ou variable d'environnement).
 */
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");
const migrationsDir = join(root, "supabase", "migrations");

function loadEnvFile(name) {
  const path = join(root, name);
  const out = {};
  for (const line of readFileSync(path, "utf8").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const i = trimmed.indexOf("=");
    if (i < 1) continue;
    const key = trimmed.slice(0, i).trim();
    let val = trimmed.slice(i + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    out[key] = val;
  }
  return out;
}

const env = loadEnvFile(".env.vercel.prod");
const connectionString =
  process.env.POSTGRES_URL_NON_POOLING?.trim() ||
  process.env.DATABASE_URL?.trim() ||
  env.POSTGRES_URL_NON_POOLING;

if (!connectionString) {
  console.error("POSTGRES_URL_NON_POOLING introuvable (.env.vercel.prod ou env).");
  process.exit(1);
}

const client = new pg.Client({
  connectionString,
  ssl: { rejectUnauthorized: false },
});

await client.connect();

await client.query(`
  create schema if not exists supabase_migrations;
  create table if not exists supabase_migrations.schema_migrations (
    version text primary key,
    statements text[],
    name text
  );
`);

const { rows: appliedRows } = await client.query(
  "select version from supabase_migrations.schema_migrations order by version",
);
const applied = new Set(appliedRows.map((r) => r.version));

const files = readdirSync(migrationsDir)
  .filter((f) => f.endsWith(".sql"))
  .sort();

const pending = files.filter((f) => !applied.has(f.replace(/\.sql$/, "")));

if (pending.length === 0) {
  console.log("Aucune migration en attente.");
  await client.end();
  process.exit(0);
}

console.log(`Migrations en attente (${pending.length}):`);
for (const file of pending) {
  console.log(" -", file);
}

for (const file of pending) {
  const version = file.replace(/\.sql$/, "");
  const sql = readFileSync(join(migrationsDir, file), "utf8");
  console.log(`\nApplication: ${file}…`);
  try {
    await client.query("BEGIN");
    await client.query(sql);
    await client.query(
      `insert into supabase_migrations.schema_migrations (version, statements, name)
       values ($1, $2::text[], $3)
       on conflict (version) do nothing`,
      [version, [sql], file],
    );
    await client.query("COMMIT");
    console.log(`OK: ${file}`);
  } catch (err) {
    await client.query("ROLLBACK");
    console.error(`ÉCHEC: ${file}`);
    console.error(err instanceof Error ? err.message : err);
    await client.end();
    process.exit(1);
  }
}

console.log("\nToutes les migrations en attente ont été appliquées.");
await client.end();
