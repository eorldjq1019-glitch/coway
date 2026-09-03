const PII_FORBIDDEN = [
  "phone",
  "tel",
  "email",
  "name",
  "customername",
  "residentnumber",
  "ssn",
  "password",
  "accountnumber",
  "address",
];

function hasPii(obj: unknown): boolean {
  if (!obj || typeof obj !== "object") return false;
  for (const key of Object.keys(obj)) {
    const lower = key.toLowerCase();
    if (PII_FORBIDDEN.some((p) => lower.includes(p))) return true;
    const val = (obj as Record<string, unknown>)[key];
    if (val && typeof val === "object" && hasPii(val)) return true;
  }
  return false;
}

const SID_KEY = "coway_partners_anon_sid_v1";
const SID_EXPIRY_KEY = "coway_partners_anon_sid_exp_v1";
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

function getOrCreateSid(): string {
  if (typeof window === "undefined") return "server_placeholder";
  try {
    const now = Date.now();
    const stored = localStorage.getItem(SID_KEY);
    const exp = Number(localStorage.getItem(SID_EXPIRY_KEY) || "0");
    if (stored && exp > now) return stored;

    const newSid = "sid_p_" + Math.random().toString(36).slice(2) + "_" + Date.now().toString(36);
    localStorage.setItem(SID_KEY, newSid);
    localStorage.setItem(SID_EXPIRY_KEY, String(now + THIRTY_DAYS_MS));
    return newSid;
  } catch {
    return "sid_fallback_p_" + Date.now();
  }
}

interface AnalyticsEvent {
  type: string;
  name: string;
  ts: number;
  props?: Record<string, unknown>;
}

let queue: AnalyticsEvent[] = [];
let flushTimer: any = null;

export function initTrack() {
  if (typeof window === "undefined") return;

  const flush = () => {
    if (queue.length === 0) return;
    const batch = {
      app: "partners",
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

  window.addEventListener("pagehide", () => flush());
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") flush();
  });
}

export function track(
  type: string,
  name: string,
  props: Record<string, unknown> = {}
) {
  if (typeof window === "undefined") return;
  if (hasPii(props)) {
    console.warn("[track] PII forbidden in partners analytics, ignoring event:", name);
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
        app: "partners",
        sid: getOrCreateSid(),
        events: queue.splice(0, 20),
      };
      const blob = new Blob([JSON.stringify(batch)], { type: "application/json" });
      navigator.sendBeacon("/api/track", blob);
    }
  }
}
