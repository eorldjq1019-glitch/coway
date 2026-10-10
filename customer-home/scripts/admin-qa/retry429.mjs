const RATE_LIMIT_RE = /\b429\b|Too Many Requests/;

export const RETRY_WAIT_MS = 20000;

export function isRateLimited(scen) {
  if (!scen) return false;

  const consoleErrors = Array.isArray(scen.consoleErrors) ? scen.consoleErrors : [];
  for (const err of consoleErrors) {
    if (RATE_LIMIT_RE.test(String(err ?? ""))) {
      return true;
    }
  }

  const httpErrors = Array.isArray(scen.httpErrors) ? scen.httpErrors : [];
  for (const err of httpErrors) {
    if (typeof err === "object" && err !== null) {
      if (err.status === 429) return true;
      if (
        RATE_LIMIT_RE.test(String(err.status ?? "")) ||
        RATE_LIMIT_RE.test(String(err.body ?? "")) ||
        RATE_LIMIT_RE.test(String(err.url ?? ""))
      ) {
        return true;
      }
      try {
        if (RATE_LIMIT_RE.test(JSON.stringify(err))) return true;
      } catch {}
    } else if (RATE_LIMIT_RE.test(String(err ?? ""))) {
      return true;
    }
  }

  return false;
}
