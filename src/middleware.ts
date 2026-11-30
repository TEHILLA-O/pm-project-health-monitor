import { NextResponse, type NextRequest } from "next/server";
import { authConfigured, cookieValue, readSessionToken, SESSION_COOKIE } from "@/lib/auth";
import { clientKey, limitFor, takeToken } from "@/lib/rate-limit";

function corsHeaders(request: NextRequest): Headers {
  const headers = new Headers();
  const origin = request.headers.get("origin");
  const allowed = (process.env.CORS_ORIGINS || "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
  if (origin && allowed.includes(origin)) {
    headers.set("Access-Control-Allow-Origin", origin);
    headers.set("Vary", "Origin");
    headers.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    headers.set("Access-Control-Allow-Headers", "Content-Type, Authorization, x-api-key");
    headers.set("Access-Control-Max-Age", "600");
  }
  return headers;
}

function securityHeaders(request: NextRequest, nonce: string): Headers {
  const headers = new Headers();
  const https = request.nextUrl.protocol === "https:" || request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() === "https";
  const upgrade = https ? "; upgrade-insecure-requests" : "";
  const csp = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    "connect-src 'self'",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
  ].join("; ");
  headers.set("Content-Security-Policy", `${csp}${upgrade}`);
  headers.set("X-Frame-Options", "DENY");
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  if (https) headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  return headers;
}

function apply(response: NextResponse, extra: Headers): NextResponse {
  extra.forEach((value, key) => response.headers.set(key, value));
  return response;
}

export async function middleware(request: NextRequest) {
  const nonce = btoa(crypto.randomUUID());
  const secure = securityHeaders(request, nonce);
  const cors = corsHeaders(request);
  const path = request.nextUrl.pathname;

  if (path.startsWith("/api") && request.method === "OPTIONS") {
    return apply(new NextResponse(null, { status: 204 }), merge(secure, cors));
  }

  if (path.startsWith("/api") && request.method !== "OPTIONS") {
    const rule = limitFor(request.method, path);
    const result = takeToken(`${rule.name}:${clientKey(request)}`, rule.limit, rule.windowMs);
    if (!result.ok) {
      const limited = NextResponse.json({ error: "Too many requests. Try again shortly." }, { status: 429 });
      limited.headers.set("Retry-After", String(result.retryAfter));
      return apply(limited, merge(secure, cors));
    }
  }

  if (authConfigured() && (path.startsWith("/settings") || path.startsWith("/automations"))) {
    const session = await readSessionToken(cookieValue(request, SESSION_COOKIE));
    if (!session) {
      const url = request.nextUrl.clone();
      url.pathname = "/login";
      url.search = `?next=${encodeURIComponent(path)}`;
      return apply(NextResponse.redirect(url), secure);
    }
  }

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", secure.get("Content-Security-Policy") || "");
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  return apply(response, merge(secure, cors));
}

function merge(left: Headers, right: Headers): Headers {
  const headers = new Headers(left);
  right.forEach((value, key) => headers.set(key, value));
  return headers;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg).*)"],
};
