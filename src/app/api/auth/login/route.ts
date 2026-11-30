import { NextResponse } from "next/server";
import { authConfigured, createSessionToken, passwordMatches, requestIsSecure, requestOrigin, safeNextPath, sessionCookie } from "@/lib/auth";
import { jsonError } from "@/lib/http";
import { loginBody } from "@/lib/schemas";
import { recordAudit } from "@/lib/store";

export const dynamic = "force-dynamic";

async function readLogin(request: Request): Promise<{ password: string; next?: string; form: boolean } | NextResponse> {
  const type = request.headers.get("content-type") || "";
  if (type.includes("application/json")) {
    const text = await request.text();
    if (text.length > 4000) return jsonError(new Error("Request is too large."), 413);
    let raw: unknown;
    try {
      raw = JSON.parse(text);
    } catch {
      return jsonError(new Error("Request body must be JSON."), 400);
    }
    const parsed = loginBody.safeParse(raw);
    if (!parsed.success) return jsonError(new Error("Request is not valid."), 422);
    return { password: parsed.data.password, next: parsed.data.next, form: false };
  }
  if (type.includes("multipart/") || type.includes("octet-stream")) {
    return jsonError(new Error("Uploads are not accepted."), 415);
  }
  const text = await request.text();
  if (text.length > 4000) return jsonError(new Error("Request is too large."), 413);
  const params = new URLSearchParams(text);
  const parsed = loginBody.safeParse({ password: params.get("password") ?? "", next: params.get("next") ?? undefined });
  if (!parsed.success) return jsonError(new Error("Request is not valid."), 422);
  return { password: parsed.data.password, next: parsed.data.next, form: true };
}

export async function POST(request: Request) {
  const body = await readLogin(request);
  if (body instanceof NextResponse) return body;
  const destination = safeNextPath(body.next);
  if (!authConfigured()) {
    if (body.form) return NextResponse.redirect(new URL("/login", requestOrigin(request)), 303);
    return jsonError(new Error("This demo is read only."), 403);
  }
  const ok = await passwordMatches(body.password);
  if (!ok) {
    await recordAudit({ actor: "anonymous", action: "auth.denied", detail: "password" });
    if (body.form) {
      const url = new URL("/login", requestOrigin(request));
      url.searchParams.set("error", "1");
      if (body.next) url.searchParams.set("next", destination);
      return NextResponse.redirect(url, 303);
    }
    return jsonError(new Error("That password is not right."), 401);
  }
  await recordAudit({ actor: "admin", action: "auth.login" });
  const token = await createSessionToken();
  const response = body.form
    ? NextResponse.redirect(new URL(destination, requestOrigin(request)), 303)
    : NextResponse.json({ ok: true, role: "admin" });
  response.headers.append("Set-Cookie", sessionCookie(token, requestIsSecure(request)));
  return response;
}
