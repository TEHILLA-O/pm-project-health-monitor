interface Bucket {
  tokens: number;
  updated: number;
}

const buckets = new Map<string, Bucket>();

export function takeToken(key: string, limit: number, windowMs: number, now = Date.now()): { ok: boolean; retryAfter: number } {
  if (buckets.size > 5000) {
    const cutoff = now - windowMs * 2;
    for (const [name, bucket] of buckets) {
      if (bucket.updated < cutoff) buckets.delete(name);
    }
  }
  const refillPerMs = limit / windowMs;
  const existing = buckets.get(key);
  if (!existing) {
    buckets.set(key, { tokens: limit - 1, updated: now });
    return { ok: true, retryAfter: 0 };
  }
  const tokens = Math.min(limit, existing.tokens + (now - existing.updated) * refillPerMs);
  if (tokens < 1) {
    return { ok: false, retryAfter: Math.max(1, Math.ceil((1 - tokens) / refillPerMs / 1000)) };
  }
  existing.tokens = tokens - 1;
  existing.updated = now;
  return { ok: true, retryAfter: 0 };
}

export function clientKey(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  const ip = forwarded?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "unknown";
  return ip.slice(0, 80);
}

export function resetRateLimits(): void {
  buckets.clear();
}

export function limitFor(method: string, pathname: string): { name: string; limit: number; windowMs: number } {
  if (pathname.startsWith("/api/auth/login")) return { name: "login", limit: 5, windowMs: 15 * 60_000 };
  if (method === "GET" || method === "HEAD") return { name: "read", limit: 60, windowMs: 60_000 };
  return { name: "write", limit: 10, windowMs: 60_000 };
}
