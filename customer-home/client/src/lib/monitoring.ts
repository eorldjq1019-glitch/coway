import * as Sentry from "@sentry/react";

export function initClientMonitoring(): void {
  const dsn = import.meta.env.VITE_SENTRY_DSN;
  if (dsn) {
    Sentry.init({
      dsn,
      environment: import.meta.env.MODE || "development",
    });
  }
}

export function captureClientError(error: Error, errorInfo?: { componentStack?: string | null }): void {
  const dsn = import.meta.env.VITE_SENTRY_DSN;
  if (dsn) {
    Sentry.captureException(error, errorInfo ? { extra: errorInfo } : undefined);
  } else {
    console.error("[ClientError]", error, errorInfo);
  }
}
