import * as Sentry from "@sentry/node";
import { maskPii } from "../../shared/pii.js";

const dsn = process.env.SENTRY_DSN;

if (dsn) {
  Sentry.init({
    dsn,
    environment: process.env.NODE_ENV || "development",
    beforeSend(event) {
      if (event.extra) {
        event.extra = maskPii(event.extra);
      }
      if (event.breadcrumbs) {
        event.breadcrumbs = event.breadcrumbs.map((b) => ({
          ...b,
          data: b.data ? maskPii(b.data) : b.data,
        }));
      }
      if (event.user) {
        event.user = maskPii(event.user);
      }
      if (event.request) {
        if (event.request.data) {
          event.request.data = maskPii(event.request.data);
        }
        if (event.request.query_string) {
          event.request.query_string = maskPii(event.request.query_string);
        }
      }
      return event;
    },
  });
}

export function captureServerError(error: unknown, context?: Record<string, unknown>): void {
  const safeContext = context ? maskPii(context) : undefined;
  if (dsn) {
    Sentry.captureException(error, safeContext ? { extra: safeContext } : undefined);
  } else {
    console.error("[ServerError]", error, safeContext ?? "");
  }
}
