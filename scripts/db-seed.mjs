import { spawn } from "node:child_process";
import pg from "pg";

function ssl() {
  const url = process.env.DATABASE_URL || "";
  if (process.env.DATABASE_SSL === "disable" || /localhost|127\.0\.0\.1/.test(url)) return false;
  return { rejectUnauthorized: true };
}

if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is not set.");
  process.exit(1);
}

await new Promise((resolve, reject) => {
  const child = spawn(process.execPath, ["scripts/db-migrate.mjs"], { stdio: "inherit" });
  child.on("exit", (code) => (code === 0 ? resolve() : reject(new Error("Migration failed."))));
});

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, ssl: ssl(), max: 1 });
try {
  const existing = await pool.query("SELECT id FROM audit_log WHERE action = 'seed' LIMIT 1");
  if (existing.rowCount === 0) {
    await pool.query("INSERT INTO audit_log (actor, action, detail) VALUES ($1, $2, $3)", [
      "system",
      "seed",
      "Database is ready for narratives, drafts, and the audit log.",
    ]);
    console.log("seeded");
  } else {
    console.log("seed already present");
  }
} finally {
  await pool.end();
}
