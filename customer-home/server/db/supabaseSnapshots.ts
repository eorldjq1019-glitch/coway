import crypto from "node:crypto";
import { ENV } from "../_core/env.js";
import { captureServerError } from "../_core/monitoring.js";
import { isSupabaseConfigured, getSupabaseClient } from "../_core/supabase.js";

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
  if (!isSupabaseConfigured()) return Promise.resolve();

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
      captureServerError(err, { stage: "supabaseSnapshots.push", key });
    }
  })();
}

export async function pullSnapshot<T>(key: string): Promise<T | null> {
  if (!isSupabaseConfigured() || !ENV.supabaseUrl || !ENV.supabaseServiceRoleKey) {
    return null;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 3000);

  try {
    const baseUrl = `${ENV.supabaseUrl.replace(/\/+$/, "")}/rest/v1/public_snapshots`;
    const url = `${baseUrl}?key=eq.${encodeURIComponent(key)}&select=payload`;
    const res = await fetch(url, {
      method: "GET",
      headers: {
        apikey: ENV.supabaseServiceRoleKey,
        Authorization: `Bearer ${ENV.supabaseServiceRoleKey}`,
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
