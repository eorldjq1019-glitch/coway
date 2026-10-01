/**
 * 🏷️ 특판 채널 세션 스토리지 및 URL 파라미터 매니저
 * 200-Line Single Responsibility Principle Compliant.
 */

const STORAGE_KEY = "coway_special_channel";

export interface SpecialChannelInfo {
  code: string;
  label: string;
  active: boolean;
  validFrom?: string;
  validTo?: string;
}

export function parseSpecialCodeFromSearch(search: string): string | null {
  if (!search) return null;
  const params = new URLSearchParams(search);
  const sp = params.get("sp") || params.get("special");
  return sp ? sp.trim().toUpperCase() : null;
}

function getStorage(): Storage | null {
  if (typeof sessionStorage !== "undefined") return sessionStorage;
  if (typeof window !== "undefined" && window.sessionStorage) return window.sessionStorage;
  return null;
}

export function getStoredSpecialChannel(): SpecialChannelInfo | null {
  const storage = getStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || !parsed.code) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function setStoredSpecialChannel(info: SpecialChannelInfo | null): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    if (!info) {
      storage.removeItem(STORAGE_KEY);
    } else {
      storage.setItem(STORAGE_KEY, JSON.stringify(info));
      if (typeof window !== "undefined") {
        try {
          (window as any).trpc?.analytics?.track?.mutate?.({ event: "special_enter", properties: { code: info.code } });
        } catch {}
      }
    }
  } catch {
    // ignore sessionStorage write errors
  }
}

export function clearSpecialChannel(): void {
  setStoredSpecialChannel(null);
}

export function isSpecialChannelActive(): boolean {
  const current = getStoredSpecialChannel();
  return Boolean(current?.active);
}

export function trackSpecialEnter(code: string): void {
  try {
    if (typeof window !== "undefined" && (window as any).__trackAnalyticsEvent) {
      (window as any).__trackAnalyticsEvent("special_enter", { code });
    }
  } catch {
    // non-blocking
  }
}

export async function handleSpecialCodeSearch(
  search: string,
  validateFn: (code: string) => Promise<{ active: boolean; code: string; label: string } | null | undefined>,
  callbacks?: {
    onValid?: (info: SpecialChannelInfo) => void;
    onInvalid?: (code: string) => void;
    onError?: (code: string) => void;
  }
): Promise<boolean> {
  const code = parseSpecialCodeFromSearch(search);
  if (!code) return false;

  try {
    const res = await validateFn(code);
    if (res && res.active) {
      const info: SpecialChannelInfo = { code: res.code, label: res.label, active: true };
      setStoredSpecialChannel(info);
      trackSpecialEnter(res.code);
      callbacks?.onValid?.(info);
      return true;
    } else {
      clearSpecialChannel();
      callbacks?.onInvalid?.(code);
      return false;
    }
  } catch {
    callbacks?.onError?.(code);
    return false;
  } finally {
    if (typeof window !== "undefined" && window.history && window.location) {
      try {
        const url = new URL(window.location.href);
        url.searchParams.delete("sp");
        url.searchParams.delete("special");
        window.history.replaceState({}, "", url.pathname + (url.search ? url.search : "") + url.hash);
      } catch {}
    }
  }
}
