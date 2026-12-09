import { NextResponse } from "next/server";
import { apiKeyConfigured, apiKeyMatches, authConfigured, cookieValue, presentedApiKey, readSessionToken, SESSION_COOKIE } from "./auth";
import { jsonError } from "./http";

export type Actor = "admin" | "api";

export async function requireWrite(
  request: Request,
  options?: { mcp?: boolean },
): Promise<{ ok: true; actor: Actor } | { ok: false; response: NextResponse }> {
  const presented = presentedApiKey(request);
  if (apiKeyConfigured() && (await apiKeyMatches(presented))) return { ok: true, actor: "api" };
  if (!options?.mcp || !apiKeyConfigured()) {
    const session = await readSessionToken(cookieValue(request, SESSION_COOKIE));
    if (session) return { ok: true, actor: "admin" };
  }
  if (options?.mcp && apiKeyConfigured()) {
    return { ok: false, response: jsonError(new Error("An API key is required."), 401) };
  }
  if (apiKeyConfigured() || authConfigured()) {
    return { ok: false, response: jsonError(new Error("Sign in to change anything."), 401) };
  }
  return { ok: false, response: jsonError(new Error("This site is read only."), 403) };
}

export async function hasAdminSession(request: Request): Promise<boolean> {
  const session = await readSessionToken(cookieValue(request, SESSION_COOKIE));
  return Boolean(session);
}
