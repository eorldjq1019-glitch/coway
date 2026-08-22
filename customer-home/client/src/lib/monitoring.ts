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
