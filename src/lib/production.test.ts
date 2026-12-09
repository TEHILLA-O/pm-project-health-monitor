import { afterEach, describe, expect, it } from "vitest";
import { analyzePortfolio } from "./analysis";
import { apiKeyMatches, createSessionToken, passwordMatches, readSessionToken, requestOrigin, SESSION_COOKIE } from "./auth";
import { requireWrite } from "./guard";
import { publicMessage, readJson } from "./http";
import { applyMigrations } from "./migrate";
import { resetRateLimits, takeToken } from "./rate-limit";
import { buildNarrative } from "./narrative";
import { assistantBody, runBody } from "./schemas";
import { buildSeedPortfolio } from "./seed";
import { createDraft, listAudit, readNarrative, recordAudit, resetStore, saveNarrative } from "./store";

const ENV_KEYS = ["ADMIN_PASSWORD", "AUTH_SECRET", "API_KEY", "DATABASE_URL"] as const;

afterEach(() => {
  for (const key of ENV_KEYS) delete process.env[key];
  resetStore();
  resetRateLimits();
});

describe("auth", () => {
  it("accepts the admin password and a signed session, and rejects tampering", async () => {
    process.env.ADMIN_PASSWORD = "correct horse";
    process.env.AUTH_SECRET = "test secret";
    expect(await passwordMatches("correct horse")).toBe(true);
    expect(await passwordMatches("wrong horse")).toBe(false);
    const now = 1_700_000_000_000;
    const token = await createSessionToken(now);
    expect(await readSessionToken(token, now + 1000)).toEqual({ role: "admin" });
    expect(await readSessionToken(token, now + 13 * 60 * 60 * 1000)).toBeNull();
    expect(await readSessionToken(`${token}x`, now + 1000)).toBeNull();
    delete process.env.ADMIN_PASSWORD;
    expect(await readSessionToken(token, now + 1000)).toBeNull();
  });

  it("keeps the demo read only until a password or an API key is set", async () => {
    const open = await requireWrite(new Request("http://localhost/api/analysis/run", { method: "POST" }));
    expect(open.ok).toBe(false);
    if (!open.ok) {
      expect(open.response.status).toBe(403);
      const body = (await open.response.json()) as { error: string; stack?: string };
      expect(body.error).toBe("This site is read only.");
      expect(body.stack).toBeUndefined();
    }

    process.env.ADMIN_PASSWORD = "correct horse";
    process.env.AUTH_SECRET = "test secret";
    const locked = await requireWrite(new Request("http://localhost/api/analysis/run", { method: "POST" }));
    expect(locked.ok).toBe(false);
    if (!locked.ok) expect(locked.response.status).toBe(401);

    const token = await createSessionToken();
    const signedIn = await requireWrite(
      new Request("http://localhost/api/analysis/run", {
        method: "POST",
        headers: { cookie: `${SESSION_COOKIE}=${encodeURIComponent(token)}` },
      }),
    );
    expect(signedIn.ok).toBe(true);
    if (signedIn.ok) expect(signedIn.actor).toBe("admin");

    process.env.API_KEY = "studio key";
    const withKey = await requireWrite(
      new Request("http://localhost/api/mcp", {
        method: "POST",
        headers: { "x-api-key": "studio key" },
      }),
      { mcp: true },
    );
    expect(withKey.ok).toBe(true);
    const cookieOnly = await requireWrite(
      new Request("http://localhost/api/mcp", {
        method: "POST",
        headers: { cookie: `${SESSION_COOKIE}=${encodeURIComponent(token)}` },
      }),
      { mcp: true },
    );
    expect(cookieOnly.ok).toBe(false);
    expect(requestOrigin(new Request("http://localhost:3001/api/auth/login", { headers: { host: "127.0.0.1:3001" } }))).toBe("http://127.0.0.1:3001");
    expect(await apiKeyMatches("studio key")).toBe(true);
    expect(await apiKeyMatches("studio kez")).toBe(false);
  });
});

describe("validation", () => {
  it("rejects a bad channel, a short question, and an oversized body", async () => {
    expect(runBody.safeParse({ channel: "sms" }).success).toBe(false);
    expect(runBody.safeParse({ createDraft: true, channel: "slack" }).success).toBe(true);
    expect(assistantBody.safeParse({ question: "a" }).success).toBe(false);
    expect(assistantBody.safeParse({ question: "Which projects are off track?" }).success).toBe(true);
    const huge = await readJson(
      new Request("http://localhost/api/analysis/run", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ note: "x".repeat(70_000) }),
      }),
      runBody,
    );
    expect(huge.ok).toBe(false);
    if (!huge.ok) expect(huge.response.status).toBe(413);
    const upload = await readJson(
      new Request("http://localhost/api/analysis/run", {
        method: "POST",
        headers: { "content-type": "multipart/form-data; boundary=x" },
        body: "not a file",
      }),
      runBody,
    );
    expect(upload.ok).toBe(false);
    if (!upload.ok) expect(upload.response.status).toBe(415);
  });

  it("hides stacks and secret looking failures", () => {
    expect(publicMessage(new Error("Boom\n    at Module._compile (src/lib/http.ts:1:1)"), 500)).toBe("Boom");
    expect(publicMessage(new Error("password authentication failed"), 500)).toBe("The request could not be completed.");
  });
});

describe("storage", () => {
  it("round trips a narrative, a draft, and an audit row in the memory store", async () => {
    const analysis = analyzePortfolio(buildSeedPortfolio("2026-11-30"), "2026-11-30");
    const narrative = buildNarrative(analysis);
    await saveNarrative("20261130", { narrative, source: "rules", note: "demo" });
    const stored = await readNarrative("20261130");
    expect(stored?.narrative.headline).toBe(narrative.headline);
    expect(stored?.note).toBe("demo");
    const draft = await createDraft({ channel: "slack", subject: "Health", body: "Body of the digest", reportId: "20261130" });
    const again = await createDraft({ channel: "slack", subject: "Health", body: "Body of the digest", reportId: "20261130" });
    expect(again.id).toBe(draft.id);
    await recordAudit({ actor: "admin", action: "auth.login" });
    const audits = await listAudit(5);
    expect(audits[0]?.action).toBe("auth.login");
    expect(audits[0]?.actor).toBe("admin");
  });

  it("applies a migration once", async () => {
    const calls: string[] = [];
    const applied: string[] = [];
    const query = async (sql: string, params?: unknown[]) => {
      calls.push(sql);
      if (sql.startsWith("SELECT id FROM schema_migrations")) return { rows: applied.map((id) => ({ id })) };
      if (sql.startsWith("INSERT INTO schema_migrations") && params?.[0]) applied.push(String(params[0]));
      return { rows: [] };
    };
    const files = [{ id: "001_init", sql: "CREATE TABLE narratives (id text);\nCREATE TABLE drafts (id text);" }];
    expect(await applyMigrations(query, files)).toEqual(["001_init"]);
    expect(await applyMigrations(query, files)).toEqual([]);
    expect(calls.some((sql) => sql.includes("CREATE TABLE narratives"))).toBe(true);
    expect(calls.filter((sql) => sql.includes("CREATE TABLE narratives"))).toHaveLength(1);
  });
});

describe("rate limit", () => {
  it("blocks the sixth login attempt in the window", () => {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      expect(takeToken("login:test", 5, 60_000, 1_000).ok).toBe(true);
    }
    const blocked = takeToken("login:test", 5, 60_000, 1_000);
    expect(blocked.ok).toBe(false);
    expect(blocked.retryAfter).toBeGreaterThan(0);
  });
});
