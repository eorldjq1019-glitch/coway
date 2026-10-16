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

export function pushSnapshot(key: string, payload: unknown): Promise<void> {
  let serialized: string;
  try {
    serialized = JSON.stringify(payload);
  } catch {
    return Promise.resolve();
  }

  const hash = crypto.createHash("sha256").update(serialized).digest("hex");
  const now = Date.now();
  const memo = pushMemo.get(key);
  if (memo && memo.hash === hash && now - memo.at < PUSH_MEMO_TTL_MS) {
    return Promise.resolve();
  }

  pushMemo.set(key, { hash, at: now });

  return (async () => {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 3000);
    try {
      const { isSupabaseConfigured, getSupabaseClient } = await import("../_core/supabase.js");
      if (!isSupabaseConfigured()) return;
      const client = getSupabaseClient();
      const upsertPromise = Promise.resolve(
        client.from("public_snapshots").upsert({
          key,
          payload: payload as any,
          payload_hash: hash,
          updated_at: new Date(now).toISOString(),
        })
      );
      const abortPromise = new Promise((_, reject) => {
        controller.signal.addEventListener("abort", () => reject(new Error("PUSH_SNAPSHOT_TIMEOUT")));
      });
      const res: any = await Promise.race([upsertPromise, abortPromise]);
      if (res?.error) {
        throw res.error;
      }
    } catch (err) {
      try {
        const { captureServerError } = await import("../_core/monitoring.js");
        captureServerError(err, { stage: "supabaseSnapshots.push", key });
      } catch (_e) {
        /* non-blocking monitoring reporting */
      }
    } finally {
      clearTimeout(timeoutId);
    }
  })();
}

export async function deleteSnapshot(key: string): Promise<boolean> {
  pushMemo.delete(key);
  let supabaseUrl: string | undefined;
  let serviceRoleKey: string | undefined;

  try {
    const { isSupabaseConfigured } = await import("../_core/supabase.js");
    if (!isSupabaseConfigured()) return false;

    const { ENV } = await import("../_core/env.js");
    supabaseUrl = ENV?.supabaseUrl;
    serviceRoleKey = ENV?.supabaseServiceRoleKey;
    if (!supabaseUrl || !serviceRoleKey) return false;
  } catch (_e) {
    return false;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 3000);

  try {
    const baseUrl = `${supabaseUrl.replace(/\/+$/, "")}/rest/v1/public_snapshots`;
    const url = `${baseUrl}?key=eq.${encodeURIComponent(key)}`;
    const res = await fetch(url, {
      method: "DELETE",
      headers: {
        apikey: serviceRoleKey,
        Authorization: `Bearer ${serviceRoleKey}`,
        "Content-Type": "application/json",
      },
      signal: controller.signal,
    });
    if (!res.ok) {
      try {
        const { captureServerError } = await import("../_core/monitoring.js");
        captureServerError(new Error(`deleteSnapshot failed: HTTP ${res.status}`), {
          stage: "supabaseSnapshots.delete",
          key,
          status: res.status,
        });
      } catch (_e) {
        /* non-blocking monitoring reporting */
      }
      return false;
    }
    return true;
  } catch (err) {
    try {
      const { captureServerError } = await import("../_core/monitoring.js");
      captureServerError(err, { stage: "supabaseSnapshots.delete", key });
    } catch (_e) {
      /* non-blocking monitoring reporting */
    }
    return false;
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function pullSnapshot<T>(key: string, opts?: { maxAgeMs?: number }): Promise<T | null> {
  let supabaseUrl: string | undefined;
  let serviceRoleKey: string | undefined;

  try {
    const { isSupabaseConfigured } = await import("../_core/supabase.js");
    if (!isSupabaseConfigured()) return null;

    const { ENV } = await import("../_core/env.js");
    supabaseUrl = ENV?.supabaseUrl;
    serviceRoleKey = ENV?.supabaseServiceRoleKey;
    if (!supabaseUrl || !serviceRoleKey) return null;
  } catch (_e) {
    return null;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 3000);

  try {
    const baseUrl = `${supabaseUrl.replace(/\/+$/, "")}/rest/v1/public_snapshots`;
    const url = `${baseUrl}?key=eq.${encodeURIComponent(key)}&select=payload,updated_at`;
    const res = await fetch(url, {
      method: "GET",
      headers: {
        apikey: serviceRoleKey,
        Authorization: `Bearer ${serviceRoleKey}`,
        "Content-Type": "application/json",
      },
      signal: controller.signal,
    });

    if (!res.ok) {
      return null;
    }

    const rows = (await res.json()) as Array<{ payload: T; updated_at?: string }>;
    if (Array.isArray(rows) && rows.length === 1 && rows[0]?.payload !== undefined) {
      const row = rows[0];
      if (row.updated_at) {
        const updatedAtMs = new Date(row.updated_at).getTime();
        if (isNaN(updatedAtMs)) {
          return null;
        }
        const now = Date.now();
        if (updatedAtMs > now + 5 * 60 * 1000) {
          return null;
        }
        const maxAgeMs =
          opts?.maxAgeMs ??
          (key === "catalog" || key.startsWith("catalog") || key.startsWith("product:")
            ? 2 * 24 * 60 * 60 * 1000
            : 7 * 24 * 60 * 60 * 1000);

        if (now - updatedAtMs > maxAgeMs) {
          return null;
        }
        return row.payload;
      }
      if (opts?.maxAgeMs !== undefined) {
        return null;
      }
      return row.payload;
    }
    return null;
  } catch (_e) {
    return null;
  } finally {
    clearTimeout(timeoutId);
  }
}
