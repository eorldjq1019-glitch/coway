import * as Sentry from "@sentry/node";

const dsn = process.env.SENTRY_DSN;

if (dsn) {
  Sentry.init({
    dsn,
    environment: process.env.NODE_ENV || "development",
  });
}

export function captureServerError(error: unknown, context?: Record<string, unknown>): void {
  if (dsn) {
    Sentry.captureException(error, context ? { extra: context } : undefined);
  } else {
    console.error("[ServerError]", error, context ?? "");
  }
}
