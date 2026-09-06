import { ComponentType, lazy, LazyExoticComponent } from "react";

export const CHUNK_RELOAD_KEY = "chunk_reload_attempted";

export function isChunkLoadError(error: unknown): boolean {
  if (!error) return false;
  const msg = error instanceof Error ? error.message : String(error);
  return (
    msg.includes("Failed to fetch dynamically imported module") ||
    msg.includes("error loading dynamically imported module") ||
    msg.includes("Importing a module script failed") ||
    (error instanceof Error && error.name === "ChunkLoadError")
  );
}

export function handleChunkLoadFailure(error: unknown): Promise<never> {
  if (typeof window !== "undefined") {
    try {
      const alreadyAttempted = sessionStorage.getItem(CHUNK_RELOAD_KEY);
      if (!alreadyAttempted) {
        sessionStorage.setItem(CHUNK_RELOAD_KEY, "true");
        window.location.reload();
        return new Promise<never>(() => {});
      }
    } catch {
      // sessionStorage unavailable
    }
  }
  throw error;
}

export function lazyWithReload<T extends ComponentType<any>>(
  factory: () => Promise<{ default: T }>
): LazyExoticComponent<T> {
  return lazy(async () => {
    try {
      const mod = await factory();
      try {
        if (typeof window !== "undefined") {
          sessionStorage.removeItem(CHUNK_RELOAD_KEY);
        }
      } catch {
        // ignore
      }
      return mod;
    } catch (error) {
      return handleChunkLoadFailure(error);
    }
  });
}
