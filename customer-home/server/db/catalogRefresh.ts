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

export async function refreshAfterCatalogMutation(opts?: { deadlineAt?: number }): Promise<{ ok: boolean; reason?: string }> {
  if (opts?.deadlineAt !== undefined && Date.now() > opts.deadlineAt) {
    return { ok: false, reason: "deadline" };
  }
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
  let timeoutMs = ENV?.isTestEnv ? 2000 : 20_000;
  if (opts?.deadlineAt !== undefined) {
    const left = opts.deadlineAt - Date.now();
    if (left <= 0) return { ok: false, reason: "deadline" };
    timeoutMs = Math.min(timeoutMs, left);
  }
  const timeoutPromise = new Promise<{ timeout: true }>((resolve) => {
    timer = setTimeout(() => resolve({ timeout: true }), timeoutMs);
  });

  try {
    const { loadCatalogFromFirestore } = await import("./catalog.js");
    const raceRes = await Promise.race([
      loadCatalogFromFirestore().then((data) => ({ timeout: false as const, data })),
      timeoutPromise,
    ]);
    if (raceRes.timeout) {
      reportError(new Error("FIRESTORE_TIMEOUT"), { stage: "refreshAfterCatalogMutation.timeout" });
      return { ok: false, reason: "FIRESTORE_TIMEOUT" };
    }
    freshList = raceRes.data;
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

  if (opts?.deadlineAt !== undefined && Date.now() > opts.deadlineAt) {
    return { ok: false, reason: "deadline" };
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
