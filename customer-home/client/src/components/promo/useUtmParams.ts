import { useEffect, useState } from "react";

const ALLOWED_UTM_KEYS = [
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_content",
  "utm_term",
  "fbclid",
] as const;

export function parseUtm(search: string): Record<string, string> {
  const result: Record<string, string> = {};
  if (!search) return result;

  const raw = search.startsWith("?") ? search.slice(1) : search;
  const params = new URLSearchParams(raw);

  for (const key of ALLOWED_UTM_KEYS) {
    const value = params.get(key);
    if (value && value.trim().length > 0) {
      result[key] = value.trim();
    }
  }

  return result;
}

const STORAGE_KEY = "promo_utm";

export function useUtmParams(): Record<string, string> {
  const [utm, setUtm] = useState<Record<string, string>>(() => {
    try {
      const stored = sessionStorage.getItem(STORAGE_KEY);
      if (stored) {
        return JSON.parse(stored);
      }
    } catch {}

    if (typeof window !== "undefined") {
      const parsed = parseUtm(window.location.search);
      if (Object.keys(parsed).length > 0) {
        try {
          sessionStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
        } catch {}
        return parsed;
      }
    }
    return {};
  });

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const stored = sessionStorage.getItem(STORAGE_KEY);
      if (stored) {
        setUtm(JSON.parse(stored));
        return;
      }
      const parsed = parseUtm(window.location.search);
      if (Object.keys(parsed).length > 0) {
        sessionStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
        setUtm(parsed);
      }
    } catch {}
  }, []);

  return utm;
}
