import * as Sentry from "@sentry/node";
import { maskTokenPath } from "./tokenPath.js";

const SENSITIVE_KEY_REGEX = /phone|tel|mobile|token|secret|password|account|email/i;
const PHONE_REGEX = /(?:\+82[\s-]?1[016789]|01[016789])[\s.-]?\d{3,4}[\s.-]?\d{4}/g;
const QUERY_PARAM_SENSITIVE_REGEX = /([?&]|^)([^&=?#\s]*?(?:phone|tel|mobile|token|secret|password|account|email)[^&=?#\s]*)=([^&#\s]*)/gi;

function partialDecode(str: string): string {
  let s = str;
  for (let i = 0; i < 3; i++) {
    const next = s.replace(/(?:%[0-9A-Fa-f]{2})+/g, (m) => {
      try {
        return decodeURIComponent(m);
      } catch {
        return m.replace(/%([0-7][0-9A-Fa-f])/g, (_, h) => String.fromCharCode(parseInt(h, 16)));
      }
    });
    if (next === s) break;
    s = next;
  }
  return s;
}

function scrubString(str: string): string {
  if (typeof str !== "string" || !str) return str;
  let s = partialDecode(str);
  s = maskTokenPath(s);
  s = s.replace(QUERY_PARAM_SENSITIVE_REGEX, "$1$2=:token");
  s = s.replace(PHONE_REGEX, "***");
  return s;
}

function scrubDeep(value: unknown, seen = new WeakSet()): unknown {
  if (value === null || typeof value !== "object") {
    if (typeof value === "string") {
      return scrubString(value);
    }
    return value;
  }

  if (seen.has(value)) {
    return value;
  }
  seen.add(value);

  if (Array.isArray(value)) {
    return value.map((item) => scrubDeep(item, seen));
  }

  const result: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value)) {
    if (SENSITIVE_KEY_REGEX.test(k)) {
      result[k] = "[redacted]";
    } else {
      result[k] = scrubDeep(v, seen);
    }
  }
  return result;
}

export function scrubServerEvent(event: any): any {
  if (!event || typeof event !== "object") return event;

  if (typeof event.transaction === "string") {
    event.transaction = scrubString(event.transaction);
  }

  if (event.extra && typeof event.extra === "object") {
    event.extra = scrubDeep(event.extra);
  }

  if (event.contexts && typeof event.contexts === "object") {
    event.contexts = scrubDeep(event.contexts);
  }

  if (event.request && typeof event.request === "object") {
    if (typeof event.request.url === "string") {
      event.request.url = scrubString(event.request.url);
    }
    if (typeof event.request.query_string === "string") {
      event.request.query_string = scrubString(event.request.query_string);
    }
    if (event.request.headers && typeof event.request.headers === "object") {
      event.request.headers = scrubDeep(event.request.headers);
    }
  }

  if (typeof event.message === "string") {
    event.message = scrubString(event.message);
  }

  if (event.exception?.values && Array.isArray(event.exception.values)) {
    for (const val of event.exception.values) {
      if (typeof val.value === "string") {
        val.value = scrubString(val.value);
      }
      if (val.stacktrace?.frames && Array.isArray(val.stacktrace.frames)) {
        for (const frame of val.stacktrace.frames) {
          if (typeof frame.filename === "string") {
            frame.filename = scrubString(frame.filename);
          }
        }
      }
    }
  }

  if (event.breadcrumbs && Array.isArray(event.breadcrumbs)) {
    for (const b of event.breadcrumbs) {
      if (typeof b.message === "string") {
        b.message = scrubString(b.message);
      }
      if (b.data && typeof b.data === "object") {
        if (typeof b.data.url === "string") {
          b.data.url = scrubString(b.data.url);
        }
        if (typeof b.data.to === "string") {
          b.data.to = scrubString(b.data.to);
        }
        if (typeof b.data.from === "string") {
          b.data.from = scrubString(b.data.from);
        }
      }
    }
  }

  return event;
}

const dsn = process.env.SENTRY_DSN;

if (dsn) {
  Sentry.init({
    dsn,
    environment: process.env.NODE_ENV || "development",
    tracesSampleRate: 0.1,
    beforeSend: scrubServerEvent,
    beforeSendTransaction: scrubServerEvent,
  });
}

export function captureServerError(error: unknown, context?: Record<string, unknown>): void {
  const currentDsn = process.env.SENTRY_DSN ?? dsn;
  if (!currentDsn) return;
  Sentry.withScope((scope) => {
    if (context) {
      scope.setExtras(scrubDeep(context) as Record<string, unknown>);
    }
    Sentry.captureException(error);
  });
}
