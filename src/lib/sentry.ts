import { log } from "./log";

function shortMessage(error: unknown): string {
  if (!(error instanceof Error)) return "error";
  return error.message.split("\n")[0].slice(0, 300);
}

export async function captureException(error: unknown, context?: Record<string, string>): Promise<void> {
  const dsn = process.env.SENTRY_DSN;
  if (!dsn) return;
  try {
    const parsed = new URL(dsn);
    const key = parsed.username;
    const project = parsed.pathname.replace(/^\//, "");
    if (!key || !project) return;
    const eventId = crypto.randomUUID().replace(/-/g, "");
    const envelope = [
      JSON.stringify({ event_id: eventId, sent_at: new Date().toISOString(), dsn }),
      JSON.stringify({ type: "event" }),
      JSON.stringify({
        event_id: eventId,
        timestamp: Date.now() / 1000,
        platform: "node",
        level: "error",
        message: shortMessage(error),
        extra: context ?? {},
      }),
    ].join("\n");
    await fetch(`${parsed.protocol}//${parsed.host}/api/${project}/envelope/`, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-sentry-envelope",
        "X-Sentry-Auth": `Sentry sentry_version=7, sentry_key=${key}`,
      },
      body: envelope,
      signal: AbortSignal.timeout(4_000),
    });
  } catch (sendError) {
    log("warn", "sentry_unavailable", { message: shortMessage(sendError) });
  }
}
