import { useState, useEffect, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { resolveHeroCopy, type ResolvedHeroCopy } from "./heroCopy";

export const STORAGE_KEY = "partners_hero_copy_v1";

export interface UseHeroCopyInput {
  prop?: {
    eyebrow?: string;
    headline?: string;
    statLine?: string;
  };
  defaults?: Partial<ResolvedHeroCopy>;
}

export interface UseHeroCopyResult extends ResolvedHeroCopy {
  ready: boolean;
}

function getStorageKey(defaults?: Partial<ResolvedHeroCopy>): string {
  return defaults ? `${STORAGE_KEY}:lp` : STORAGE_KEY;
}

function readStoredHeroCopy(storageKey: string): ResolvedHeroCopy | null {
  try {
    const raw = typeof window !== "undefined" ? window.localStorage?.getItem(storageKey) : null;
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.eyebrow === "string" && typeof parsed.headline === "string" && typeof parsed.statLine === "string") {
      return { eyebrow: parsed.eyebrow, headline: parsed.headline, statLine: parsed.statLine };
    }
  } catch {}
  return null;
}

function writeStoredHeroCopy(storageKey: string, copy: ResolvedHeroCopy) {
  try {
    if (typeof window !== "undefined") {
      window.localStorage?.setItem(storageKey, JSON.stringify(copy));
    }
  } catch {}
}

export function useHeroCopy(input?: UseHeroCopyInput): UseHeroCopyResult {
  const configQuery = trpc.public.config.useQuery();
  const slidesQuery = trpc.public.heroSlides.useQuery();

  const configLoading = (configQuery as any).isLoading === true;
  const slidesLoading = (slidesQuery as any).isLoading === true;
  const isFetching = configLoading || slidesLoading;
  const isError = Boolean((configQuery as any).isError || (slidesQuery as any).isError);

  const storageKey = getStorageKey(input?.defaults);
  const [timedOut, setTimedOut] = useState(false);
  const [cachedCopy] = useState<ResolvedHeroCopy | null>(() => readStoredHeroCopy(storageKey));

  useEffect(() => {
    if (!isFetching) return;
    const timer = setTimeout(() => {
      setTimedOut(true);
    }, 2000);
    return () => clearTimeout(timer);
  }, [isFetching]);

  const slide = slidesQuery.data?.[0];
  const freshCopy = useMemo(() => {
    return resolveHeroCopy({
      prop: input?.prop,
      config: configQuery.data,
      slide,
      defaults: input?.defaults,
    });
  }, [input?.prop, configQuery.data, slide, input?.defaults]);

  const hasReceived = !isFetching;

  useEffect(() => {
    if (hasReceived && !isError) {
      writeStoredHeroCopy(storageKey, freshCopy);
    }
  }, [hasReceived, isError, freshCopy, storageKey]);

  const hasProp = Boolean(input?.prop?.eyebrow || input?.prop?.headline || input?.prop?.statLine);
  const ready = hasProp || !isFetching || isError || timedOut || Boolean(cachedCopy);

  if (hasReceived || isError || timedOut || hasProp || !cachedCopy) {
    return { ...freshCopy, ready };
  }

  return { ...cachedCopy, ready };
}
