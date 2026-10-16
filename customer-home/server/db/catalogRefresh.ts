import { ENV } from "../_core/env.js";
import { invalidatePublicRead } from "./publicReadCache.js";
import { isFirestoreBreakerOpen, isFirestoreOutageError, tripFirestoreBreaker } from "./firestoreBreaker.js";
import type { CatalogProductWithVersion } from "./catalogTypes.js";

export function _resetCatalogRefreshForTests(): void {}

function reportError(err: unknown, ctx: Record<string, unknown>): void {
  try {
    void import("../_core/monitoring.js")
      .then(({ captureServerError }) => { void captureServerError(err, ctx); })
      .catch(() => { /* ignore */ });
  } catch {
    /* ignore */
  }
}

export async function refreshAfterCatalogMutation(): Promise<{ ok: boolean; reason?: string }> {
  if (await isFirestoreBreakerOpen()) {
    return { ok: false, reason: "breaker" };
  }

  try {
    await invalidatePublicRead("product");
  } catch (err) {
    reportError(err, { stage: "refreshAfterCatalogMutation.invalidatePublicRead" });
  }

  let freshList: CatalogProductWithVersion[] | null = null;
  let timer: NodeJS.Timeout | undefined;
  const timeoutMs = ENV?.isTestEnv ? 2000 : 20_000;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("FIRESTORE_TIMEOUT")), timeoutMs);
  });

  try {
    const { loadCatalogFromFirestore } = await import("./catalog.js");
    freshList = await Promise.race([loadCatalogFromFirestore(), timeoutPromise]);
  } catch (err: any) {
    if (isFirestoreOutageError(err)) {
      await tripFirestoreBreaker(err instanceof Error ? err.message : String(err));
    }
    reportError(err, { stage: "refreshAfterCatalogMutation.loadCatalogFromFirestore" });
    return { ok: false, reason: err instanceof Error ? err.message : String(err) };
  } finally {
    if (timer) clearTimeout(timer);
  }

  if (!freshList || !Array.isArray(freshList)) {
    return { ok: false, reason: "no_catalog_data" };
  }

  try {
    const { setCachedCatalogProducts } = await import("./catalogCache.js");
    await setCachedCatalogProducts(freshList, { throwOnError: true });
  } catch (err: any) {
    reportError(err, { stage: "refreshAfterCatalogMutation.setCachedCatalogProducts" });
    return { ok: false, reason: "snapshot" };
  }

  return { ok: true };
}
