import crypto from "node:crypto";

interface PushMemo {
  hash: string;
  at: number;
}

const pushMemo = new Map<string, PushMemo>();
const PUSH_MEMO_TTL_MS = 10 * 60 * 1000; // 10 minutes

export function _resetSnapshotPushMemoForTests(): void {
  pushMemo.clear();
}

async function reportSnapError(err: unknown, stage: string, extra?: Record<string, unknown>): Promise<void> {
  try {
    const { captureServerError } = await import("../_core/monitoring.js");
    captureServerError(err, { stage, ...extra });
  } catch (_e) {
    /* non-blocking monitoring reporting */
  }
}

export function pushSnapshot(key: string, payload: unknown, opts?: { throwOnError?: boolean }): Promise<void> {
  let serialized: string;
  try {
    serialized = JSON.stringify(payload);
  } catch (err) {
    if (opts?.throwOnError) return Promise.reject(err);
    return Promise.resolve();
  }

  const hash = crypto.createHash("sha256").update(serialized).digest("hex");
  const now = Date.now();
  const memo = pushMemo.get(key);
  if (memo && memo.hash === hash && now - memo.at < PUSH_MEMO_TTL_MS) {
    return Promise.resolve();
  }

  return (async () => {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 3000);
    try {
      const { isSupabaseConfigured, getSupabaseClient } = await import("../_core/supabase.js");
      if (!isSupabaseConfigured()) {
        if (opts?.throwOnError) throw new Error("SUPABASE_NOT_CONFIGURED");
        return;
      }
      const client = getSupabaseClient();
      const upsertPromise = Promise.resolve(
        client.from("public_snapshots").upsert({
          key, payload: payload as any, payload_hash: hash, updated_at: new Date(now).toISOString(),
        })
      );
      const abortPromise = new Promise((_, reject) => {
        controller.signal.addEventListener("abort", () => reject(new Error("PUSH_SNAPSHOT_TIMEOUT")));
      });
      const res: any = await Promise.race([upsertPromise, abortPromise]);
      if (res?.error) throw res.error;
      pushMemo.set(key, { hash, at: Date.now() });
    } catch (err) {
      await reportSnapError(err, "supabaseSnapshots.push", { key });
      if (opts?.throwOnError) throw err;
    } finally {
      clearTimeout(timeoutId);
    }
  })();
}

async function getSupabaseRestConfig(): Promise<{ url: string; key: string } | null> {
  try {
    const { isSupabaseConfigured } = await import("../_core/supabase.js");
    if (!isSupabaseConfigured()) return null;
    const { ENV } = await import("../_core/env.js");
    if (!ENV?.supabaseUrl || !ENV?.supabaseServiceRoleKey) return null;
    return { url: ENV.supabaseUrl.replace(/\/+$/, ""), key: ENV.supabaseServiceRoleKey };
  } catch {
    return null;
  }
}

export async function deleteSnapshot(key: string): Promise<boolean> {
  pushMemo.delete(key);
  const cfg = await getSupabaseRestConfig();
  if (!cfg) return false;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 3000);

  try {
    const url = `${cfg.url}/rest/v1/public_snapshots?key=eq.${encodeURIComponent(key)}`;
    const headers = { apikey: cfg.key, Authorization: `Bearer ${cfg.key}`, "Content-Type": "application/json" };
    const res = await fetch(url, { method: "DELETE", headers, signal: controller.signal });
    if (!res.ok) {
      await reportSnapError(new Error(`deleteSnapshot failed: HTTP ${res.status}`), "supabaseSnapshots.delete", {
        key,
        status: res.status,
      });
      return false;
    }
    return true;
  } catch (err) {
    await reportSnapError(err, "supabaseSnapshots.delete", { key });
    return false;
  } finally {
    clearTimeout(timeoutId);
  }
}

export function snapshotAgeOk(
  key: string,
  updatedAt?: string | number | Date | null,
  maxAgeMs?: number
): boolean {
  if (!updatedAt) return false;
  const ms = typeof updatedAt === "number" ? updatedAt : new Date(updatedAt).getTime();
  if (isNaN(ms)) return false;
  const now = Date.now();
  if (ms > now + 5 * 60 * 1000) return false;
  const limit =
    maxAgeMs ??
    (key === "catalog" || key.startsWith("catalog") || key.startsWith("product:") ? 2 * 86400000 : 7 * 86400000);
  return now - ms <= limit;
}

export async function pullSnapshot<T>(
  key: string,
  opts?: { maxAgeMs?: number; ignoreAge?: boolean }
): Promise<T | null> {
  const cfg = await getSupabaseRestConfig();
  if (!cfg) return null;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 3000);

  try {
    const url = `${cfg.url}/rest/v1/public_snapshots?key=eq.${encodeURIComponent(key)}&select=payload,updated_at`;
    const headers = { apikey: cfg.key, Authorization: `Bearer ${cfg.key}`, "Content-Type": "application/json" };
    const res = await fetch(url, { method: "GET", headers, signal: controller.signal });

    if (!res.ok) return null;

    const rows = (await res.json()) as Array<{ payload: T; updated_at?: string | null }>;
    if (Array.isArray(rows) && rows.length === 1 && rows[0]?.payload !== undefined) {
      const row = rows[0];
      if (row.updated_at === null) return null;
      if (opts?.ignoreAge) return row.payload;
      if (row.updated_at) {
        if (!snapshotAgeOk(key, row.updated_at, opts?.maxAgeMs)) return null;
        return row.payload;
      }
      if (opts?.maxAgeMs !== undefined) return null;
      return row.payload;
    }
    return null;
  } catch {
    return null;
  } finally {
    clearTimeout(timeoutId);
  }
}

export type StrictSnapshotResult<T> = { found: true; payload: T } | { found: false };

export async function pullSnapshotStrict<T>(key: string): Promise<StrictSnapshotResult<T>> {
  const cfg = await getSupabaseRestConfig();
  if (!cfg) throw new Error("SUPABASE_NOT_CONFIGURED");

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 3000);
  const abortPromise = new Promise<never>((_, reject) => {
    controller.signal.addEventListener("abort", () => reject(new Error("PULL_SNAPSHOT_TIMEOUT")));
  });

  try {
    const url = `${cfg.url}/rest/v1/public_snapshots?key=eq.${encodeURIComponent(key)}&select=payload`;
    const headers = { apikey: cfg.key, Authorization: `Bearer ${cfg.key}`, "Content-Type": "application/json" };
    const res = await Promise.race([
      fetch(url, { method: "GET", headers, signal: controller.signal }),
      abortPromise,
    ]);

    if (!res.ok) {
      throw new Error(`SUPABASE_FETCH_FAILED: ${res.status}`);
    }

    const rows = (await res.json()) as Array<{ payload: T }>;
    if (!Array.isArray(rows)) throw new Error("SUPABASE_INVALID_RESPONSE");
    if (rows.length === 0) return { found: false };
    if (rows[0]?.payload !== undefined) return { found: true, payload: rows[0].payload };
    return { found: false };
  } finally {
    clearTimeout(timeoutId);
  }
}
