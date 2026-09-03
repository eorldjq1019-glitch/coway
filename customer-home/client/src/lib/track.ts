import { hasPiiKeys, type AnalyticsEvent } from "../../../shared/analytics";

const SID_KEY = "coway_anon_sid_v1";
const SID_EXPIRY_KEY = "coway_anon_sid_exp_v1";
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

function getOrCreateSid(): string {
  if (typeof window === "undefined") return "server_placeholder";
  try {
    const now = Date.now();
    const stored = localStorage.getItem(SID_KEY);
    const exp = Number(localStorage.getItem(SID_EXPIRY_KEY) || "0");
    if (stored && exp > now) return stored;

    const newSid = "sid_" + Math.random().toString(36).slice(2) + "_" + Date.now().toString(36);
    localStorage.setItem(SID_KEY, newSid);
    localStorage.setItem(SID_EXPIRY_KEY, String(now + THIRTY_DAYS_MS));
    return newSid;
  } catch {
    return "sid_fallback_" + Date.now();
  }
}

let queue: AnalyticsEvent[] = [];
let flushTimer: any = null;
let currentApp: "customer" | "partners" = "customer";

export function initTrack(app: "customer" | "partners" = "customer") {
  currentApp = app;
  if (typeof window === "undefined") return;

  const flush = () => {
    if (queue.length === 0) return;
    const batch = {
      app: currentApp,
      sid: getOrCreateSid(),
      events: queue.splice(0, 20),
    };
    const bodyStr = JSON.stringify(batch);
    if (typeof navigator !== "undefined" && navigator.sendBeacon) {
      const blob = new Blob([bodyStr], { type: "application/json" });
      navigator.sendBeacon("/api/track", blob);
    } else {
      fetch("/api/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: bodyStr,
        keepalive: true,
      }).catch(() => {});
    }
  };

  if (!flushTimer) {
    flushTimer = setInterval(flush, 5000);
  }

  const handlePageHide = () => flush();
  window.addEventListener("pagehide", handlePageHide);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") flush();
  });
}

export function track(
  type: AnalyticsEvent["type"],
  name: string,
  props: Record<string, unknown> = {}
) {
  if (typeof window === "undefined") return;
  if (hasPiiKeys(props)) {
    console.warn("[track] PII forbidden in analytics props, ignoring event:", name);
    return;
  }

  queue.push({
    type,
    name,
    ts: Date.now(),
    props,
  });

  if (queue.length >= 20) {
    if (typeof navigator !== "undefined" && navigator.sendBeacon) {
      const batch = {
        app: currentApp,
        sid: getOrCreateSid(),
        events: queue.splice(0, 20),
      };
      const blob = new Blob([JSON.stringify(batch)], { type: "application/json" });
      navigator.sendBeacon("/api/track", blob);
    }
  }
}
