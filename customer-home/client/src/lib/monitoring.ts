import { maskPhoneNumber } from "@shared/pii";
import { maskTokenPath } from "@shared/tokenPath";

export interface ClientErrorPayload {
  message: string;
  stack?: string;
  url: string;
  userAgent: string;
  viewport: string;
  ts: number;
  buildId: string;
  sessionId: string;
}

const MAX_SESSION_ERRORS = 20;
const seenErrorKeys = new Set<string>();
let errorCountThisSession = 0;
let isInitialized = false;

export function maskTextPii(text: string): string {
  if (!text) return "";
  return text
    .replace(/01[016789]-?\d{3,4}-?\d{4}/g, (p) => maskPhoneNumber(p))
    .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, "*****@***.***")
    .replace(/\b\d{6}-?[1-4]\d{6}\b/g, "******-*******");
}

function getSessionId(): string {
  try {
    const key = "coway_client_err_sid";
    let sid = sessionStorage.getItem(key);
    if (!sid) {
      sid = Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
      sessionStorage.setItem(key, sid);
    }
    return sid;
  } catch {
    return "session-" + Math.random().toString(36).slice(2, 10);
  }
}

function getSanitizedUrl(): string {
  try {
    return maskTokenPath(window.location.pathname || "/");
  } catch {
    return "/";
  }
}

function getViewport(): string {
  try {
    return `${window.innerWidth}x${window.innerHeight}`;
  } catch {
    return "unknown";
  }
}

function getUserAgent(): string {
  try {
    return navigator.userAgent || "unknown";
  } catch {
    return "unknown";
  }
}

export function sendClientError(payload: ClientErrorPayload): void {
  const body = JSON.stringify(payload);
  let beaconSent = false;
  if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
    try {
      const blob = new Blob([body], { type: "application/json" });
      beaconSent = navigator.sendBeacon("/api/client-error", blob);
    } catch {
      beaconSent = false;
    }
  }

  if (!beaconSent && typeof fetch === "function") {
    try {
      fetch("/api/client-error", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body,
        keepalive: true,
      }).catch(() => {
        // network failure intentionally swallowed
      });
    } catch {
      // ignore
    }
  }
}

export function captureClientError(
  error: Error | unknown,
  errorInfo?: { componentStack?: string | null; stack?: string }
): void {
  if (errorCountThisSession >= MAX_SESSION_ERRORS) return;

  const rawMessage = error instanceof Error ? error.message : typeof error === "string" ? error : "Unknown error";
  const rawStack =
    (error instanceof Error ? error.stack : undefined) ||
    errorInfo?.stack ||
    errorInfo?.componentStack ||
    "";

  const message = maskTextPii(rawMessage).slice(0, 1000);
  const stack = maskTextPii(rawStack).slice(0, 2048);

  const dedupeKey = `${message}::${stack.slice(0, 200)}`;
  if (seenErrorKeys.has(dedupeKey)) return;

  seenErrorKeys.add(dedupeKey);
  errorCountThisSession++;

  const buildId = import.meta.env.VITE_BUILD_ID || "bundle-default";
  const payload: ClientErrorPayload = {
    message,
    stack: stack || undefined,
    url: getSanitizedUrl(),
    userAgent: getUserAgent(),
    viewport: getViewport(),
    ts: Date.now(),
    buildId,
    sessionId: getSessionId(),
  };

  sendClientError(payload);
}

export function initClientMonitoring(): void {
  if (typeof window === "undefined" || isInitialized) return;
  isInitialized = true;

  window.addEventListener("error", (event: ErrorEvent) => {
    const err = event.error || event.message;
    captureClientError(err instanceof Error ? err : new Error(String(err || "Error")));
  });

  window.addEventListener("unhandledrejection", (event: PromiseRejectionEvent) => {
    const reason = event.reason;
    captureClientError(reason instanceof Error ? reason : new Error(String(reason || "UnhandledRejection")));
  });
}

export function resetClientMonitoringForTests(): void {
  seenErrorKeys.clear();
  errorCountThisSession = 0;
  isInitialized = false;
}
