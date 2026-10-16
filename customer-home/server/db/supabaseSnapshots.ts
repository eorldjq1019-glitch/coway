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
    try {
      const { isSupabaseConfigured, getSupabaseClient } = await import("../_core/supabase.js");
      if (!isSupabaseConfigured()) return;
      const client = getSupabaseClient();
      const res = await client.from("public_snapshots").upsert({
        key,
        payload: payload as any,
        payload_hash: hash,
        updated_at: new Date(now).toISOString(),
      });
      if (res.error) {
        throw res.error;
      }
    } catch (err) {
      try {
        const { captureServerError } = await import("../_core/monitoring.js");
        captureServerError(err, { stage: "supabaseSnapshots.push", key });
      } catch {
        // Ignore monitoring import or reporting failure
      }
    }
  })();
}

export async function pullSnapshot<T>(key: string): Promise<T | null> {
  let supabaseUrl: string | undefined;
  let serviceRoleKey: string | undefined;

  try {
    const { isSupabaseConfigured } = await import("../_core/supabase.js");
    if (!isSupabaseConfigured()) return null;

    const { ENV } = await import("../_core/env.js");
    supabaseUrl = ENV?.supabaseUrl;
    serviceRoleKey = ENV?.supabaseServiceRoleKey;
    if (!supabaseUrl || !serviceRoleKey) return null;
  } catch {
    return null;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 3000);

  try {
    const baseUrl = `${supabaseUrl.replace(/\/+$/, "")}/rest/v1/public_snapshots`;
    const url = `${baseUrl}?key=eq.${encodeURIComponent(key)}&select=payload`;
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

    const rows = (await res.json()) as Array<{ payload: T }>;
    if (Array.isArray(rows) && rows.length === 1 && rows[0]?.payload !== undefined) {
      return rows[0].payload;
    }
    return null;
  } catch {
    return null;
  } finally {
    clearTimeout(timeoutId);
  }
}
