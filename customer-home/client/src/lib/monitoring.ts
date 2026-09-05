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
    const code = error?.name ?? "Error";
    const path = errorInfo?.componentStack?.trim().slice(0, 120) ?? error?.message ?? "unknown";
    console.error(`[ClientError] code=${code} path=${path}`);
  }
}
