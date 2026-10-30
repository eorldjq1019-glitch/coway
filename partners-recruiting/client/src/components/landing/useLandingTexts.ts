import React, { createContext, useContext, useEffect, useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { LANDING_TEXT_DEFAULTS, sanitizeLandingTexts } from "@shared/landingTexts";

export const STORAGE_KEY = "partners_landing_texts_v1";

export function readStoredLandingTexts(): Record<string, string> {
  try {
    if (typeof window !== "undefined") {
      const raw = window.localStorage?.getItem(STORAGE_KEY);
      if (raw) return sanitizeLandingTexts(raw);
    }
  } catch {}
  return {};
}

export function writeStoredLandingTexts(texts: Record<string, string>) {
  try {
    if (typeof window !== "undefined") {
      window.localStorage?.setItem(STORAGE_KEY, JSON.stringify(texts));
    }
  } catch {}
}

const LandingTextContext = createContext<Record<string, string> | null>(null);

export function LandingTextProvider({
  texts: initialTexts,
  children,
}: {
  texts?: Record<string, string>;
  children: React.ReactNode;
}) {
  const [cached, setCached] = useState<Record<string, string>>(() => initialTexts ?? readStoredLandingTexts());

  let serverTexts: Record<string, string> | undefined;
  try {
    const configQuery = trpc.public.config.useQuery();
    serverTexts = (configQuery?.data as any)?.landingTexts;
  } catch {
    // trpc context missing in isolated tests
  }

  useEffect(() => {
    if (initialTexts !== undefined) {
      setCached(initialTexts);
      return;
    }
    if (serverTexts && typeof serverTexts === "object") {
      setCached(serverTexts);
      writeStoredLandingTexts(serverTexts);
    }
  }, [serverTexts, initialTexts]);

  const value = useMemo(() => {
    return { ...LANDING_TEXT_DEFAULTS, ...cached };
  }, [cached]);

  return React.createElement(LandingTextContext.Provider, { value }, children);
}

export function useLandingTexts(): Record<string, string> {
  const ctx = useContext(LandingTextContext);
  if (ctx) return ctx;

  // Provider 바깥에서 직접 호출 시: localStorage 캐시 + 기본값 조합
  const stored = readStoredLandingTexts();
  let serverTexts: Record<string, string> | undefined;
  try {
    const configQuery = trpc.public.config.useQuery();
    serverTexts = (configQuery?.data as any)?.landingTexts;
  } catch {}

  if (serverTexts && typeof serverTexts === "object") {
    writeStoredLandingTexts(serverTexts);
    return { ...LANDING_TEXT_DEFAULTS, ...stored, ...serverTexts };
  }

  return { ...LANDING_TEXT_DEFAULTS, ...stored };
}
