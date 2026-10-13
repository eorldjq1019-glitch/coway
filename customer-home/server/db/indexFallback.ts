export function isMissingIndexError(e: unknown): boolean {
  if (!e) return false;
  if (typeof e === "string") {
    return e.includes("requires an index") || e.includes("FAILED_PRECONDITION");
  }
  if (typeof e === "object") {
    const err = e as { code?: unknown; status?: unknown; message?: unknown };
    if (err.code === 9 || err.code === "9" || err.code === "FAILED_PRECONDITION" || err.status === 9) {
      return true;
    }
    if (typeof err.message === "string") {
      const msg = err.message;
      if (msg.includes("requires an index") || msg.includes("FAILED_PRECONDITION")) {
        return true;
      }
    }
  }
  return false;
}

export async function withIndexFallback<T>(
  primary: () => Promise<T>,
  fallback: () => Promise<T>,
  stage: string
): Promise<T> {
  try {
    return await primary();
  } catch (error) {
    if (isMissingIndexError(error)) {
      console.warn(stage);
      return await fallback();
    }
    throw error;
  }
}
