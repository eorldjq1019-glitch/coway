const FORBIDDEN_QUERY_KEYS = new Set([
  "key",
  "api_key",
  "apikey",
  "access_token",
]);

export async function llmFetch(
  url: string,
  init: RequestInit = {},
  timeoutMs = 10_000
): Promise<Response> {
  const parsed = new URL(url, "https://llm.local");
  parsed.searchParams.forEach((_val, k) => {
    if (FORBIDDEN_QUERY_KEYS.has(k.toLowerCase())) {
      throw new Error("llmFetch: API key must be sent in a header");
    }
  });

  const timeoutSignal = AbortSignal.timeout(timeoutMs);
  const signal = init.signal
    ? AbortSignal.any([init.signal, timeoutSignal])
    : timeoutSignal;

  return fetch(url, { ...init, signal });
}
