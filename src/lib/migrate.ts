export interface MigrationFile {
  id: string;
  sql: string;
}

export interface MigrationQuery {
  (sql: string, params?: unknown[]): Promise<{ rows: { id?: string }[] }>;
}

export function sqlStatements(sql: string): string[] {
  return sql
    .split(/;\s*(?:\n|$)/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0 && !part.split("\n").every((line) => line.trim().startsWith("--") || line.trim() === ""));
}

export async function applyMigrations(query: MigrationQuery, files: MigrationFile[]): Promise<string[]> {
  await query(`CREATE TABLE IF NOT EXISTS schema_migrations (
    id text PRIMARY KEY,
    applied_at timestamptz NOT NULL DEFAULT now()
  )`);
  const existing = await query("SELECT id FROM schema_migrations");
  const done = new Set(existing.rows.map((row) => row.id).filter((id): id is string => Boolean(id)));
  const applied: string[] = [];
  for (const file of files) {
    if (done.has(file.id)) continue;
    for (const statement of sqlStatements(file.sql)) {
      await query(statement);
    }
    await query("INSERT INTO schema_migrations (id) VALUES ($1) ON CONFLICT DO NOTHING", [file.id]);
    applied.push(file.id);
  }
  return applied;
}
