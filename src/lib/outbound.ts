function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function fetchWithRetry(
  url: string | URL,
  init: RequestInit & { retries?: number; timeoutMs?: number } = {},
): Promise<Response> {
  const { retries = 1, timeoutMs = 20_000, ...rest } = init;
  let last: unknown;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      const response = await fetch(url, { ...rest, signal: AbortSignal.timeout(timeoutMs) });
      if (response.status >= 500 && attempt < retries) {
        await wait(200 * (attempt + 1));
        continue;
      }
      return response;
    } catch (error) {
      last = error;
      if (attempt >= retries) break;
      await wait(200 * (attempt + 1));
    }
  }
  throw last instanceof Error ? last : new Error("Outbound request failed.");
}
