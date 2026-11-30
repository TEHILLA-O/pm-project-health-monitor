import { NextResponse } from "next/server";
import { z } from "zod";
import { log } from "./log";
import { captureException } from "./sentry";

export function publicMessage(error: unknown, status: number): string {
  if (!(error instanceof Error)) return status >= 500 ? "The request could not be completed." : "Request failed.";
  const first = error.message.split("\n")[0].replace(/\s+at\s+.+$/, "").trim();
  if (!first || first.length > 240) return status >= 500 ? "The request could not be completed." : "Request failed.";
  if (status >= 500 && /password|secret|stack|sql|ECONN|ENOTFOUND/i.test(first)) return "The request could not be completed.";
  return first;
}

export function jsonError(error: unknown, status = 400): NextResponse {
  const message = publicMessage(error, status);
  log(status >= 500 ? "error" : "warn", "request_failed", { status, message });
  if (status >= 500) void captureException(error, { status: String(status) });
  return NextResponse.json({ error: message }, { status });
}

const MAX_BODY = 65_536;

export async function readJson<T>(
  request: Request,
  schema: z.ZodType<T>,
): Promise<{ ok: true; data: T } | { ok: false; response: NextResponse }> {
  const type = request.headers.get("content-type") || "";
  if (type.includes("multipart/") || type.includes("octet-stream")) {
    return { ok: false, response: jsonError(new Error("Uploads are not accepted."), 415) };
  }
  const declared = Number(request.headers.get("content-length") || "0");
  if (Number.isFinite(declared) && declared > MAX_BODY) {
    return { ok: false, response: jsonError(new Error("Request is too large."), 413) };
  }
  let text = "";
  try {
    text = await request.text();
  } catch {
    return { ok: false, response: jsonError(new Error("Request body must be JSON."), 400) };
  }
  if (text.length > MAX_BODY) {
    return { ok: false, response: jsonError(new Error("Request is too large."), 413) };
  }
  let raw: unknown = {};
  if (text.trim()) {
    try {
      raw = JSON.parse(text) as unknown;
    } catch {
      return { ok: false, response: jsonError(new Error("Request body must be JSON."), 400) };
    }
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) return { ok: false, response: jsonError(new Error("Request is not valid."), 422) };
  return { ok: true, data: parsed.data };
}

export function parseQuery<T>(
  request: Request,
  schema: z.ZodType<T>,
): { ok: true; data: T } | { ok: false; response: NextResponse } {
  const params = Object.fromEntries(new URL(request.url).searchParams.entries());
  const parsed = schema.safeParse(params);
  if (!parsed.success) return { ok: false, response: jsonError(new Error("Request is not valid."), 422) };
  return { ok: true, data: parsed.data };
}

export function parseId(id: string): { ok: true; id: string } | { ok: false; response: NextResponse } {
  if (!/^[A-Za-z0-9_-]{1,80}$/.test(id)) {
    return { ok: false, response: jsonError(new Error("Request is not valid."), 422) };
  }
  return { ok: true, id };
}
