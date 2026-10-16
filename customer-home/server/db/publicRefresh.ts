export const PUBLIC_KEYS: Record<string, string> = {
  "categories:public": "categories",
  "banners:raw": "banners",
  "reviews:all": "reviews",
  "sysconf:public": "sysconf",
  "growth:public": "growth",
};

export async function loaderFor(key: string): Promise<(() => Promise<any>) | null> {
  const { getActiveLoader } = await import("./publicReadPrime.js");
  const active = getActiveLoader(key);
  if (active) return active;

  switch (key) {
    case "categories:public": {
      const mod = await import("./storeCategories.js");
      return mod.loadPublicCategories;
    }
    case "banners:raw": {
      const mod = await import("./storeBanners.js");
      return mod.loadPublicBanners;
    }
    case "reviews:all": {
      const mod = await import("./storeReviews.js");
      return mod.loadPublicReviews;
    }
    case "sysconf:public": {
      const mod = await import("./admin.systemConfig.js");
      return mod.loadPublicSysconf;
    }
    case "growth:public": {
      const mod = await import("../routers/growthRules.js");
      return mod.loadGrowthPublic;
    }
    default:
      return null;
  }
}

export async function refreshPublicKey(key: string): Promise<{ ok: boolean; reason?: string }> {
  try {
    const { isFirestoreBreakerOpen, tripFirestoreBreaker, isFirestoreOutageError } = await import(
      "./firestoreBreaker.js"
    );
    if (await isFirestoreBreakerOpen()) {
      return { ok: false, reason: "breaker" };
    }

    const loader = await loaderFor(key);
    if (!loader) {
      return { ok: false, reason: "unknown_key" };
    }

    let timer: NodeJS.Timeout | undefined;
    const timeoutPromise = new Promise<{ timeout: true }>((resolve) => {
      timer = setTimeout(() => resolve({ timeout: true }), 20_000);
    });

    try {
      const raceRes = await Promise.race([
        loader().then((data) => ({ timeout: false as const, data })),
        timeoutPromise,
      ]);
      if (raceRes.timeout) {
        return { ok: false, reason: "timeout" };
      }
      const { primePublicRead } = await import("./publicReadPrime.js");
      await primePublicRead(key, raceRes.data);
      return { ok: true };
    } catch (loaderErr: any) {
      if (isFirestoreOutageError(loaderErr)) {
        const msg = loaderErr instanceof Error ? loaderErr.message : String(loaderErr);
        await tripFirestoreBreaker(msg);
      }
      const reason = loaderErr instanceof Error ? loaderErr.message : String(loaderErr);
      return { ok: false, reason };
    } finally {
      if (timer) clearTimeout(timer);
    }
  } catch (err: any) {
    return { ok: false, reason: err instanceof Error ? err.message : String(err) };
  }
}

export async function refreshPublicPrefix(
  prefix: string,
  timeoutMs = 5000
): Promise<{ ok: boolean; reason?: string }> {
  const targetKeys = Object.entries(PUBLIC_KEYS)
    .filter(([k, tag]) => tag === prefix || k.startsWith(prefix))
    .map(([k]) => k);

  if (targetKeys.length === 0) {
    return { ok: false, reason: "not_in_public_keys" };
  }

  const runRefresh = async (): Promise<{ ok: boolean; reason?: string }> => {
    for (const key of targetKeys) {
      const res = await refreshPublicKey(key);
      if (!res.ok) {
        return res;
      }
    }
    return { ok: true };
  };

  let timer: NodeJS.Timeout | undefined;
  const timeoutPromise = new Promise<{ ok: boolean; reason: string }>((resolve) => {
    timer = setTimeout(() => resolve({ ok: false, reason: "timeout" }), timeoutMs);
  });

  try {
    return await Promise.race([runRefresh(), timeoutPromise]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function refreshAllPublic(): Promise<{
  keys: Record<string, { ok: boolean; reason?: string }>;
  catalog: boolean;
  catalogReason?: string;
  degraded?: boolean;
  hidden?: boolean;
  indexNow?: { status?: number | string; sent?: number; skipped?: string };
}> {
  const startAt = Date.now();
  const ALL_TIMEOUT_MS = 90_000;
  const keysResult: Record<string, { ok: boolean; reason?: string }> = {};

  for (const key of Object.keys(PUBLIC_KEYS)) {
    if (Date.now() - startAt >= ALL_TIMEOUT_MS) {
      keysResult[key] = { ok: false, reason: "skipped" };
    } else {
      keysResult[key] = await refreshPublicKey(key);
    }
  }

  let catalogOk = false;
  let catalogReason: string | undefined;
  if (Date.now() - startAt < ALL_TIMEOUT_MS) {
    try {
      const { refreshAfterCatalogMutation } = await import("./catalogRefresh.js");
      const catRes = await refreshAfterCatalogMutation();
      catalogOk = Boolean(catRes?.ok);
      catalogReason = catRes?.reason;
    } catch (err: any) {
      catalogOk = false;
      catalogReason = err instanceof Error ? err.message : String(err);
    }
  }

  let hiddenOk = false;
  if (Date.now() - startAt < ALL_TIMEOUT_MS) {
    try {
      const { pushHiddenReviewsSnapshot } = await import("./hiddenReviews.js");
      hiddenOk = await pushHiddenReviewsSnapshot();
    } catch {
      hiddenOk = false;
    }
  }

  let indexNowResult: { status?: number | string; sent?: number; skipped?: string } | undefined;
  try {
    const { pingIndexNow } = await import("../seo/indexNow.js");
    const ping = await pingIndexNow({ manual: false });
    indexNowResult = { status: ping.status, sent: ping.sent, skipped: ping.skipped };
  } catch {
    indexNowResult = { status: "error", sent: 0 };
  }

  const isCatalogBreaker = catalogReason === "breaker";
  return {
    keys: keysResult,
    catalog: catalogOk,
    ...(catalogReason ? { catalogReason } : {}),
    ...(isCatalogBreaker ? { degraded: true } : {}),
    hidden: hiddenOk,
    indexNow: indexNowResult,
  };
}
