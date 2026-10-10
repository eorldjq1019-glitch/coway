import * as Sentry from "@sentry/react";
import { maskTokenPath, maskTokenDeep } from "../../../server/_core/tokenPath";

export function scrubSentryEvent(event: any): any {
  if (!event || typeof event !== "object") return event;

  if (typeof event.transaction === "string") {
    event.transaction = maskTokenPath(event.transaction);
  }

  if (event.extra && typeof event.extra === "object") {
    event.extra = maskTokenDeep(event.extra);
  }

  if (event.contexts && typeof event.contexts === "object") {
    event.contexts = maskTokenDeep(event.contexts);
  }

  if (event.request) {
    if (typeof event.request.url === "string") {
      event.request.url = maskTokenPath(event.request.url);
    }
    if (typeof event.request.query_string === "string") {
      event.request.query_string = maskTokenPath(event.request.query_string);
    }
  }

  if (typeof event.message === "string") {
    event.message = maskTokenPath(event.message);
  }

  if (event.exception?.values && Array.isArray(event.exception.values)) {
    for (const val of event.exception.values) {
      if (typeof val.value === "string") {
        val.value = maskTokenPath(val.value);
      }
      if (val.stacktrace?.frames && Array.isArray(val.stacktrace.frames)) {
        for (const frame of val.stacktrace.frames) {
          if (typeof frame.filename === "string") {
            frame.filename = maskTokenPath(frame.filename);
          }
        }
      }
    }
  }

  if (event.breadcrumbs && Array.isArray(event.breadcrumbs)) {
    for (const b of event.breadcrumbs) {
      if (typeof b.message === "string") {
        b.message = maskTokenPath(b.message);
      }
      if (b.data && typeof b.data === "object") {
        if (typeof b.data.url === "string") {
          b.data.url = maskTokenPath(b.data.url);
        }
        if (typeof b.data.to === "string") {
          b.data.to = maskTokenPath(b.data.to);
        }
        if (typeof b.data.from === "string") {
          b.data.from = maskTokenPath(b.data.from);
        }
      }
    }
  }

  return event;
}

const dsn = import.meta.env.VITE_SENTRY_DSN;

export function initClientMonitoring(): void {
  if (!dsn) return;
  Sentry.init({
    dsn,
    environment: import.meta.env.MODE,
    tracesSampleRate: 0.1,
    beforeSend: scrubSentryEvent,
  });
}
