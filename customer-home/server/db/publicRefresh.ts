export const PUBLIC_KEYS: Record<string, string> = {
  "categories:public": "categories", "banners:raw": "banners", "reviews:all": "reviews",
  "sysconf:public": "sysconf", "growth:public": "growth", "pricing:rules": "pricing",
  "homeLayout": "homeLayout",
};

export async function loaderFor(key: string): Promise<(() => Promise<any>) | null> {
  const { getActiveLoader } = await import("./publicReadPrime.js");
  const active = getActiveLoader(key);
  if (active) return active;
  switch (key) {
    case "categories:public": return (await import("./storeCategories.js")).loadPublicCategories;
    case "banners:raw": return (await import("./storeBanners.js")).loadPublicBanners;
    case "reviews:all": return (await import("./storeReviews.js")).loadPublicReviews;
    case "sysconf:public": return (await import("./admin.systemConfig.js")).loadPublicSysconf;
    case "growth:public": return (await import("../routers/growthRules.js")).loadGrowthPublic;
    case "pricing:rules": return (await import("./pricingRulesRead.js")).loadPublicPricingRules;
    case "homeLayout": return (await import("./homeLayoutStore.js")).loadPublishedHomeLayout;
    default: return null;
  }
}

export async function refreshPublicKey(
  key: string,
  timeoutMs = 20_000,
  deadlineAt?: number
): Promise<{ ok: boolean; reason?: string }> {
  try {
    if (deadlineAt !== undefined && Date.now() > deadlineAt) return { ok: false, reason: "deadline" };
    const { isFirestoreBreakerOpen, tripFirestoreBreaker, isFirestoreOutageError } = await import("./firestoreBreaker.js");
    if (await isFirestoreBreakerOpen()) return { ok: false, reason: "breaker" };
    const loader = await loaderFor(key);
    if (!loader) return { ok: false, reason: "unknown_key" };

    let timer: NodeJS.Timeout | undefined;
    const timeoutPromise = new Promise<{ timeout: true }>((resolve) => {
      timer = setTimeout(() => resolve({ timeout: true }), timeoutMs);
    });

    try {
      const raceRes = await Promise.race([
        loader().then((data) => ({ timeout: false as const, data })),
        timeoutPromise,
      ]);
      if (raceRes.timeout) return { ok: false, reason: "timeout" };
      if (deadlineAt !== undefined && Date.now() > deadlineAt) {
        return { ok: false, reason: "deadline" };
      }
      const { primePublicRead } = await import("./publicReadPrime.js");
      await primePublicRead(key, raceRes.data);
      return { ok: true };
    } catch (loaderErr: any) {
      if (isFirestoreOutageError(loaderErr)) {
        const msg = loaderErr instanceof Error ? loaderErr.message : String(loaderErr);
        await tripFirestoreBreaker(msg);
      }
      return { ok: false, reason: loaderErr instanceof Error ? loaderErr.message : String(loaderErr) };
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
  const targetKeys = Object.entries(PUBLIC_KEYS).filter(([k, tag]) => tag === prefix || k.startsWith(prefix)).map(([k]) => k);
  if (targetKeys.length === 0) return { ok: false, reason: "not_in_public_keys" };

  const runRefresh = async (): Promise<{ ok: boolean; reason?: string }> => {
    for (const key of targetKeys) {
      const res = await refreshPublicKey(key);
      if (!res.ok) return res;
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
  catalog: boolean; catalogReason?: string; degraded?: boolean; hidden?: boolean;
  indexNow?: { status?: number | string; sent?: number; skipped?: string };
}> {
  const startAt = Date.now(), DEADLINE_MS = 25_000;
  const deadlineAt = startAt + DEADLINE_MS;
  const rem = () => Math.max(0, deadlineAt - Date.now());
  const keysResult: Record<string, { ok: boolean; reason?: string }> = {};

  for (const key of Object.keys(PUBLIC_KEYS)) {
    const left = rem();
    if (left <= 0) {
      keysResult[key] = { ok: false, reason: "deadline" };
    } else {
      let timer: NodeJS.Timeout | undefined;
      const timeoutPromise = new Promise<{ ok: false; reason: string }>((r) => { timer = setTimeout(() => r({ ok: false, reason: "deadline" }), left); });
      try {
        keysResult[key] = await Promise.race([refreshPublicKey(key, left + 5000, deadlineAt), timeoutPromise]);
      } finally {
        if (timer) clearTimeout(timer);
      }
    }
  }

  let catalogOk = false, catalogReason: string | undefined;
  const catLeft = rem();
  if (catLeft <= 0) {
    catalogOk = false;
    catalogReason = "deadline";
  } else {
    let timer: NodeJS.Timeout | undefined;
    const timeoutPromise = new Promise<{ ok: false; reason: string }>((r) => { timer = setTimeout(() => r({ ok: false, reason: "deadline" }), catLeft); });
    try {
      const runCat = async () => {
        const { refreshAfterCatalogMutation } = await import("./catalogRefresh.js");
        const res = await refreshAfterCatalogMutation({ deadlineAt });
        return { ok: Boolean(res?.ok), reason: res?.reason };
      };
      const catRes = await Promise.race([runCat(), timeoutPromise]);
      catalogOk = catRes.ok;
      catalogReason = catRes.reason;
    } catch (err: any) {
      catalogOk = false;
      catalogReason = err instanceof Error ? err.message : String(err);
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  let hiddenOk = false;
  const hiddenLeft = rem();
  if (hiddenLeft <= 0) {
    hiddenOk = false;
  } else {
    let timer: NodeJS.Timeout | undefined;
    const timeoutPromise = new Promise<boolean>((r) => { timer = setTimeout(() => r(false), hiddenLeft); });
    try {
      const runHidden = async () => (await import("./hiddenReviews.js")).pushHiddenReviewsSnapshot();
      hiddenOk = await Promise.race([runHidden(), timeoutPromise]);
    } catch {
      hiddenOk = false;
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  let indexNowResult: { status?: number | string; sent?: number; skipped?: string } | undefined;
  const indexLeft = rem();
  if (indexLeft < 6_000) {
    indexNowResult = { skipped: "deadline", sent: 0 };
  } else {
    let timer: NodeJS.Timeout | undefined;
    const timeoutPromise = new Promise<{ status: "timeout"; sent: 0; skipped: "deadline" }>((r) => {
      timer = setTimeout(() => r({ status: "timeout", sent: 0, skipped: "deadline" }), indexLeft);
    });
    try {
      const runIndex = async () => {
        const ping = await (await import("../seo/indexNow.js")).pingIndexNow({ manual: false, deadlineAt });
        return { status: ping.status, sent: ping.sent, skipped: ping.skipped };
      };
      indexNowResult = await Promise.race([runIndex(), timeoutPromise]);
    } catch {
      indexNowResult = { status: "error", sent: 0 };
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  const isCatalogBreaker = catalogReason === "breaker";
  const hasDeadline = Object.values(keysResult).some((k) => k.reason === "deadline") || catalogReason === "deadline";
  const isDegraded = isCatalogBreaker || hasDeadline;

  return {
    keys: keysResult,
    catalog: catalogOk,
    ...(catalogReason ? { catalogReason } : {}),
    ...(isDegraded ? { degraded: true } : {}),
    hidden: hiddenOk,
    indexNow: indexNowResult,
  };
}
