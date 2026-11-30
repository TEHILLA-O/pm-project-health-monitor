import pg from "pg";
import type { Draft, DraftChannel, Narrative, NarrativeSource } from "./types";
import { log } from "./log";
import type { AuditInput, SavedNarrative, Storage } from "./store-types";

const { Pool } = pg;

let pool: pg.Pool | null = null;

function databaseSsl(): false | { rejectUnauthorized: boolean } {
  const url = process.env.DATABASE_URL || "";
  if (process.env.DATABASE_SSL === "disable" || /localhost|127\.0\.0\.1/.test(url)) return false;
  return { rejectUnauthorized: true };
}

function getPool(): pg.Pool {
  if (!pool) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) throw new Error("The database could not be reached.");
    pool = new Pool({
      connectionString,
      max: 3,
      connectionTimeoutMillis: 8_000,
      ssl: databaseSsl(),
    });
    pool.on("error", (error) => {
      log("error", "database_pool", { code: "code" in error ? String(error.code) : "unknown" });
    });
  }
  return pool;
}

function fail(error: unknown): never {
  const code = typeof error === "object" && error && "code" in error ? String(error.code) : "unknown";
  log("error", "database_query", { code });
  throw new Error("The database could not be reached.");
}

function asIso(value: unknown): string {
  if (value instanceof Date) return value.toISOString();
  return String(value);
}

function draftFromRow(row: pg.QueryResultRow): Draft {
  return {
    id: String(row.id),
    channel: row.channel as DraftChannel,
    status: row.status as Draft["status"],
    subject: String(row.subject),
    body: String(row.body),
    reportId: String(row.report_id),
    createdAt: asIso(row.created_at),
    resolvedAt: row.resolved_at ? asIso(row.resolved_at) : undefined,
    resultNote: row.result_note ? String(row.result_note) : undefined,
  };
}

export function createPostgresStorage(): Storage {
  return {
    async saveNarrative(reportId, saved) {
      try {
        await getPool().query(
          `INSERT INTO narratives (report_id, narrative, source, note, updated_at)
           VALUES ($1, $2::jsonb, $3, $4, now())
           ON CONFLICT (report_id) DO UPDATE
           SET narrative = EXCLUDED.narrative, source = EXCLUDED.source, note = EXCLUDED.note, updated_at = now()`,
          [reportId, JSON.stringify(saved.narrative), saved.source, saved.note ?? null],
        );
      } catch (error) {
        fail(error);
      }
    },
    async readNarrative(reportId) {
      try {
        const result = await getPool().query("SELECT narrative, source, note FROM narratives WHERE report_id = $1", [reportId]);
        const row = result.rows[0];
        if (!row) return undefined;
        return {
          narrative: row.narrative as Narrative,
          source: row.source as NarrativeSource,
          note: row.note ? String(row.note) : undefined,
        } satisfies SavedNarrative;
      } catch (error) {
        fail(error);
      }
    },
    async listDrafts() {
      try {
        const result = await getPool().query("SELECT * FROM drafts ORDER BY created_at DESC");
        return result.rows.map(draftFromRow);
      } catch (error) {
        fail(error);
      }
    },
    async createDraft(input) {
      const id = `draft_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
      const createdAt = new Date().toISOString();
      try {
        const inserted = await getPool().query(
          `INSERT INTO drafts (id, channel, status, subject, body, report_id, created_at)
           VALUES ($1, $2, 'pending', $3, $4, $5, $6)
           ON CONFLICT (report_id, channel) WHERE status = 'pending' DO NOTHING
           RETURNING *`,
          [id, input.channel, input.subject, input.body, input.reportId, createdAt],
        );
        if (inserted.rows[0]) return draftFromRow(inserted.rows[0]);
        const existing = await getPool().query(
          "SELECT * FROM drafts WHERE report_id = $1 AND channel = $2 AND status = 'pending' LIMIT 1",
          [input.reportId, input.channel],
        );
        if (!existing.rows[0]) throw new Error("The draft could not be saved.");
        return draftFromRow(existing.rows[0]);
      } catch (error) {
        if (error instanceof Error && error.message === "The draft could not be saved.") throw error;
        fail(error);
      }
    },
    async getDraft(id) {
      try {
        const result = await getPool().query("SELECT * FROM drafts WHERE id = $1", [id]);
        return result.rows[0] ? draftFromRow(result.rows[0]) : undefined;
      } catch (error) {
        fail(error);
      }
    },
    async updateDraft(id, patch) {
      try {
        const result = await getPool().query(
          `UPDATE drafts
           SET status = $2, result_note = $3, resolved_at = $4
           WHERE id = $1
           RETURNING *`,
          [id, patch.status, patch.resultNote ?? null, patch.resolvedAt ?? null],
        );
        return result.rows[0] ? draftFromRow(result.rows[0]) : undefined;
      } catch (error) {
        fail(error);
      }
    },
    async appendAudit(event: AuditInput) {
      try {
        const result = await getPool().query(
          `INSERT INTO audit_log (at, actor, action, target, detail)
           VALUES ($1, $2, $3, $4, $5)
           RETURNING id, at, actor, action, target, detail`,
          [event.at ?? new Date().toISOString(), event.actor, event.action, event.target ?? null, event.detail ?? null],
        );
        const row = result.rows[0];
        return {
          id: String(row.id),
          at: asIso(row.at),
          actor: String(row.actor),
          action: String(row.action),
          target: row.target ? String(row.target) : undefined,
          detail: row.detail ? String(row.detail) : undefined,
        };
      } catch (error) {
        fail(error);
      }
    },
    async listAudit(limit) {
      try {
        const result = await getPool().query(
          "SELECT id, at, actor, action, target, detail FROM audit_log ORDER BY at DESC LIMIT $1",
          [limit],
        );
        return result.rows.map((row) => ({
          id: String(row.id),
          at: asIso(row.at),
          actor: String(row.actor),
          action: String(row.action),
          target: row.target ? String(row.target) : undefined,
          detail: row.detail ? String(row.detail) : undefined,
        }));
      } catch (error) {
        fail(error);
      }
    },
    async ping() {
      try {
        await getPool().query("SELECT 1");
        return true;
      } catch (error) {
        log("error", "database_ping", { code: typeof error === "object" && error && "code" in error ? String(error.code) : "unknown" });
        return false;
      }
    },
  };
}

export async function closePool(): Promise<void> {
  if (!pool) return;
  await pool.end();
  pool = null;
}
