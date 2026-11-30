import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import pg from "pg";

function statements(sql) {
  return sql
    .split(/;\s*(?:\n|$)/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0 && !part.split("\n").every((line) => line.trim().startsWith("--") || line.trim() === ""));
}

function ssl() {
  const url = process.env.DATABASE_URL || "";
  if (process.env.DATABASE_SSL === "disable" || /localhost|127\.0\.0\.1/.test(url)) return false;
  return { rejectUnauthorized: true };
}

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  console.error("DATABASE_URL is not set.");
  process.exit(1);
}

const pool = new pg.Pool({ connectionString, ssl: ssl(), max: 1 });

try {
  await pool.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
    id text PRIMARY KEY,
    applied_at timestamptz NOT NULL DEFAULT now()
  )`);
  const existing = await pool.query("SELECT id FROM schema_migrations");
  const done = new Set(existing.rows.map((row) => row.id));
  const dir = path.join(process.cwd(), "db", "migrations");
  const files = (await readdir(dir)).filter((name) => name.endsWith(".sql")).sort();
  for (const name of files) {
    const id = name.replace(/\.sql$/, "");
    if (done.has(id)) {
      console.log(`skip ${id}`);
      continue;
    }
    const sql = await readFile(path.join(dir, name), "utf8");
    for (const statement of statements(sql)) {
      await pool.query(statement);
    }
    await pool.query("INSERT INTO schema_migrations (id) VALUES ($1) ON CONFLICT DO NOTHING", [id]);
    console.log(`applied ${id}`);
  }
} finally {
  await pool.end();
}
