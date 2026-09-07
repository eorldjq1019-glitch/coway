import { maskPii } from "../../shared/pii.js";

export function captureServerError(error: unknown, context?: Record<string, unknown>): void {
  const safeContext = context ? maskPii(context) : undefined;
  console.error("[ServerError]", error, safeContext ?? "");
}

