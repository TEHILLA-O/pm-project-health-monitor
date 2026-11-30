const encoder = new TextEncoder();
export const SESSION_COOKIE = "ph_session";
const SESSION_MS = 12 * 60 * 60 * 1000;

export function authConfigured(): boolean {
  return Boolean(process.env.ADMIN_PASSWORD);
}

export function apiKeyConfigured(): boolean {
  return Boolean(process.env.API_KEY);
}

function bytesToB64url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

function b64urlToBytes(value: string): Uint8Array {
  const padded = value.replaceAll("-", "+").replaceAll("_", "/") + "===".slice((value.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

function timingEqual(left: Uint8Array, right: Uint8Array): boolean {
  const length = Math.max(left.length, right.length);
  let mismatch = left.length === right.length ? 0 : 1;
  for (let index = 0; index < length; index += 1) {
    mismatch |= (left[index] ?? 0) ^ (right[index] ?? 0);
  }
  return mismatch === 0;
}

async function sha256(value: string): Promise<Uint8Array> {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(value));
  return new Uint8Array(digest);
}

async function sign(secret: string, value: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(value));
  return bytesToB64url(new Uint8Array(signature));
}

export async function signingSecret(): Promise<string> {
  if (process.env.AUTH_SECRET) return process.env.AUTH_SECRET;
  if (process.env.ADMIN_PASSWORD) return bytesToB64url(await sha256(`projecthub:${process.env.ADMIN_PASSWORD}`));
  return "";
}

export async function passwordMatches(input: string): Promise<boolean> {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected || !input) return false;
  return timingEqual(await sha256(expected), await sha256(input));
}

export async function apiKeyMatches(presented: string | null | undefined): Promise<boolean> {
  const expected = process.env.API_KEY;
  if (!expected || !presented) return false;
  return timingEqual(await sha256(expected), await sha256(presented));
}

export function presentedApiKey(request: Request): string | null {
  const header = request.headers.get("x-api-key");
  if (header) return header;
  const authorization = request.headers.get("authorization");
  if (!authorization) return null;
  const [scheme, token] = authorization.split(" ");
  if (scheme?.toLowerCase() !== "bearer" || !token) return null;
  return token;
}

export function cookieValue(request: Request, name: string): string | null {
  const header = request.headers.get("cookie");
  if (!header) return null;
  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return decodeURIComponent(rest.join("="));
  }
  return null;
}

export async function createSessionToken(now = Date.now()): Promise<string> {
  const payload = bytesToB64url(encoder.encode(JSON.stringify({ role: "admin", exp: now + SESSION_MS })));
  const signature = await sign(await signingSecret(), payload);
  return `${payload}.${signature}`;
}

export async function readSessionToken(token: string | null | undefined, now = Date.now()): Promise<{ role: "admin" } | null> {
  if (!token || !authConfigured()) return null;
  const [payload, signature] = token.split(".");
  if (!payload || !signature || token.split(".").length !== 2) return null;
  const expected = await sign(await signingSecret(), payload);
  const left = b64urlToBytes(signature);
  const right = b64urlToBytes(expected);
  if (!timingEqual(left, right)) return null;
  try {
    const data = JSON.parse(new TextDecoder().decode(b64urlToBytes(payload))) as { role?: string; exp?: number };
    if (data.role !== "admin" || typeof data.exp !== "number" || data.exp <= now) return null;
    return { role: "admin" };
  } catch {
    return null;
  }
}

export function sessionCookie(token: string, secure: boolean): string {
  const secureFlag = secure ? "; Secure" : "";
  return `${SESSION_COOKIE}=${encodeURIComponent(token)}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${SESSION_MS / 1000}${secureFlag}`;
}

export function clearSessionCookie(secure: boolean): string {
  const secureFlag = secure ? "; Secure" : "";
  return `${SESSION_COOKIE}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0${secureFlag}`;
}

export function requestOrigin(request: Request): string {
  const forwardedHost = request.headers.get("x-forwarded-host");
  const host = forwardedHost?.split(",")[0]?.trim() || request.headers.get("host");
  const proto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() || (request.url.startsWith("https:") ? "https" : "http");
  if (host && !host.includes("\n") && !host.includes(" ")) return `${proto}://${host}`;
  return new URL(request.url).origin;
}

export function requestIsSecure(request: Request): boolean {
  const proto = request.headers.get("x-forwarded-proto");
  if (proto) return proto.split(",")[0].trim() === "https";
  return request.url.startsWith("https:");
}

export function safeNextPath(value: string | null | undefined): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("://") || value.includes("\\")) return "/";
  if (value.startsWith("/login") || value.startsWith("/api")) return "/";
  return value.slice(0, 200);
}
