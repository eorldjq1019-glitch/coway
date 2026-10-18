import { useEffect, useRef, useSyncExternalStore } from "react";

export const DEFAULT_ADMIN_IDLE_TIMEOUT_MS = 10 * 60 * 1000; // 10분 (600,000ms)
export const ADMIN_LAST_ACTIVITY_KEY = "adminLastActivity";

let isIdleGlobal = false;
const idleSubscribers = new Set<() => void>();
let lastActivityTimestamp = Date.now();
let lastWakeTimestamp = -10000;

export function getIsAdminIdle(): boolean {
  return isIdleGlobal;
}

export function subscribeAdminIdle(callback: () => void): () => void {
  idleSubscribers.add(callback);
  return () => {
    idleSubscribers.delete(callback);
  };
}

export function useIsAdminIdle(): boolean {
  return useSyncExternalStore(subscribeAdminIdle, getIsAdminIdle, () => false);
}

export function setAdminIdleForTest(idle: boolean): void {
  if (isIdleGlobal !== idle) {
    isIdleGlobal = idle;
    idleSubscribers.forEach((cb) => {
      try { cb(); } catch {}
    });
  }
}

export function resetAdminIdleState(): void {
  isIdleGlobal = false;
  lastActivityTimestamp = Date.now();
  lastWakeTimestamp = -10000;
  idleSubscribers.clear();
}

function triggerWake(onWake?: () => void) {
  const now = Date.now();
  if (lastWakeTimestamp > 0 && now - lastWakeTimestamp < 1000) return;
  lastWakeTimestamp = now;
  if (onWake) {
    try { onWake(); } catch {}
  }
}

export function recordAdminActivity(onWake?: () => void): void {
  const now = Date.now();
  lastActivityTimestamp = now;

  if (typeof window !== "undefined" && window.localStorage) {
    try {
      window.localStorage.setItem(ADMIN_LAST_ACTIVITY_KEY, String(now));
    } catch {}
  }

  if (isIdleGlobal) {
    isIdleGlobal = false;
    idleSubscribers.forEach((cb) => {
      try { cb(); } catch {}
    });
    triggerWake(onWake);
  }
}

export interface UseAdminIdleOptions {
  timeoutMs?: number;
  onWake?: () => void;
}

export function useAdminIdle(options?: UseAdminIdleOptions) {
  const isIdle = useIsAdminIdle();
  const timeoutMs = options?.timeoutMs ?? DEFAULT_ADMIN_IDLE_TIMEOUT_MS;
  const onWakeRef = useRef(options?.onWake);
  const lastActivityRef = useRef(lastActivityTimestamp);

  useEffect(() => {
    onWakeRef.current = options?.onWake;
  }, [options?.onWake]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    let lastPointerTime = -10000;
    const handleActivity = () => {
      const now = Date.now();
      lastActivityRef.current = now;
      recordAdminActivity(onWakeRef.current);
    };

    const handlePointerMove = () => {
      const now = Date.now();
      if (now - lastPointerTime >= 1000) {
        lastPointerTime = now;
        handleActivity();
      }
    };

    const handleVisibilityChange = () => {
      if (typeof document !== "undefined" && !document.hidden) {
        handleActivity();
        triggerWake(onWakeRef.current);
      }
    };

    const handleStorage = (e: StorageEvent) => {
      if (e.key === ADMIN_LAST_ACTIVITY_KEY && e.newValue) {
        const val = Number(e.newValue);
        if (!Number.isNaN(val)) {
          lastActivityRef.current = Math.max(lastActivityRef.current, val);
          lastActivityTimestamp = Math.max(lastActivityTimestamp, val);
          if (isIdleGlobal) {
            isIdleGlobal = false;
            idleSubscribers.forEach((cb) => {
              try { cb(); } catch {}
            });
            triggerWake(onWakeRef.current);
          }
        }
      }
    };

    const checkIntervalMs = Math.min(5000, timeoutMs);
    const timerId = setInterval(() => {
      const now = Date.now();
      let latest = Math.max(lastActivityRef.current, lastActivityTimestamp);

      if (window.localStorage) {
        try {
          const stored = Number(window.localStorage.getItem(ADMIN_LAST_ACTIVITY_KEY));
          if (!Number.isNaN(stored) && stored > latest) {
            latest = stored;
            lastActivityRef.current = stored;
            lastActivityTimestamp = stored;
          }
        } catch {}
      }

      if (now - latest >= timeoutMs) {
        if (!isIdleGlobal) {
          isIdleGlobal = true;
          idleSubscribers.forEach((cb) => {
            try { cb(); } catch {}
          });
        }
      }
    }, checkIntervalMs);

    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    window.addEventListener("pointerdown", handleActivity, { passive: true });
    window.addEventListener("keydown", handleActivity, { passive: true });
    window.addEventListener("wheel", handleActivity, { passive: true });
    window.addEventListener("touchstart", handleActivity, { passive: true });
    window.addEventListener("scroll", handleActivity, { passive: true });
    window.addEventListener("focus", handleActivity, { passive: true });
    document.addEventListener("visibilitychange", handleVisibilityChange, { passive: true });
    window.addEventListener("storage", handleStorage);

    return () => {
      clearInterval(timerId);
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerdown", handleActivity);
      window.removeEventListener("keydown", handleActivity);
      window.removeEventListener("wheel", handleActivity);
      window.removeEventListener("touchstart", handleActivity);
      window.removeEventListener("scroll", handleActivity);
      window.removeEventListener("focus", handleActivity);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("storage", handleStorage);
    };
  }, [timeoutMs]);

  return {
    isIdle,
    resetIdle: () => {
      recordAdminActivity(onWakeRef.current);
    },
  };
}
