import { firestore } from "../_core/firestore.js";
import { getPool } from "../_core/db/index.js";
import { remainingMs } from "../_core/db/deadline.js";
import { isFirestoreBreakerOpen } from "../db/firestoreBreaker.js";
import { getControlSource } from "./wiring.js";
import { DsUnavailableError } from "./inboxTypes.js";
import type { InboxSubmitDeps } from "./inboxSubmit.js";
import type { ControlSource } from "./controlSource.js";

export interface PrimaryCacheEntry {
  primary: "firestore" | "supabase";
  revision: number | string;
  readAtMs: number;
}

const CACHE_TTL_MS = 30_000;
let cachedPrimary: PrimaryCacheEntry | null = null;

export function setPrimaryCacheForTest(entry: PrimaryCacheEntry | null): void {
  cachedPrimary = entry;
}

export function resetInboxWiringCacheForTest(): void {
  cachedPrimary = null;
}

export async function selectInboxSide(
  controlSource: Pick<ControlSource, "get">,
  options?: { now?: () => number; force?: boolean }
): Promise<"pg" | "fs"> {
  const getNow = options?.now ?? Date.now;
  const currentNow = getNow();

  try {
    const res = await controlSource.get({ force: options?.force });
    if (res.record && (res.record.primary === "firestore" || res.record.primary === "supabase")) {
      cachedPrimary = {
        primary: res.record.primary,
        revision: res.record.n ?? 0,
        readAtMs: currentNow,
      };
      return res.record.primary === "firestore" ? "pg" : "fs";
    }
  } catch {
    // Fall back to memory cache
  }

  if (cachedPrimary && currentNow - cachedPrimary.readAtMs <= CACHE_TTL_MS) {
    return cachedPrimary.primary === "firestore" ? "pg" : "fs";
  }

  throw new DsUnavailableError(
    "DS_INBOX_UNAVAILABLE",
    "Cannot determine primary store: control record unreadable and cache stale or missing"
  );
}

export async function createInboxDeps(
  overrides: Partial<InboxSubmitDeps> & { controlSource?: Pick<ControlSource, "get"> } = {},
  options?: { now?: () => number; force?: boolean }
): Promise<InboxSubmitDeps> {
  const controlSource = overrides.controlSource ?? getControlSource();
  const side = overrides.side ?? (await selectInboxSide(controlSource, options));
  return {
    primary: overrides.primary ?? (async () => ({ receivedAt: new Date().toISOString() })),
    encrypt: overrides.encrypt ?? ((plain: string) => plain),
    side,
    pg: overrides.pg ?? getPool(),
    fs: overrides.fs ?? {
      doc: (path: string) => firestore.doc(path),
      runTransaction: (fn) => firestore.runTransaction(fn),
    },
    remainingMs: overrides.remainingMs ?? remainingMs,
    isBreakerOpen: overrides.isBreakerOpen ?? isFirestoreBreakerOpen,
    now: overrides.now ?? Date.now,
    serverNow: overrides.serverNow ?? (() => new Date().toISOString()),
    onKeyReused: overrides.onKeyReused,
    ...overrides,
  };
}
