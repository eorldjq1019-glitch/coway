// DS 복사본 쌍: customer-home/server/ds ↔ partners-recruiting/server/ds — 바이트 동일 유지(partners copyParity.test.ts)
import {
  INBOX_PRIMARY_TIMEOUT_MS,
  INBOX_WRITE_TIMEOUT_MS,
  INBOX_MIN_REMAINING_FOR_PRIMARY_MS,
  canonicalPayloadHash,
  validateAndNormalizeKey,
  validateKind,
  DsInboxInputError,
  DsKeyReusedError,
  DsUnavailableError,
  type InboxAck,
  type InboxKind,
} from "./inboxTypes.js";
import { isBusinessError } from "./inboxAllow.js";
import { insertComparePg, type PgInboxClient } from "./inboxPg.js";
import { insertCompareFs, type FsInboxDb } from "./inboxFs.js";

export interface InboxSubmitInput {
  key: string;
  kind: InboxKind;
  body: Record<string, unknown>;
  refRaw?: string | null;
  targetId?: string | null;
  verified?: boolean;
}

export interface InboxSubmitDeps {
  primary: (ctx: { key: string; payloadHash: string }) => Promise<{ receivedAt: string }>;
  encrypt: (plain: string) => Promise<string> | string;
  side: "pg" | "fs";
  pg?: PgInboxClient;
  fs?: FsInboxDb;
  remainingMs?: () => number;
  isBreakerOpen?: () => Promise<boolean> | boolean;
  now?: () => number;
  onKeyReused?: (info: { id: string; kind: string }) => void;
  serverNow?: () => string;
  timeoutMsPrimary?: number;
  timeoutMsWrite?: number;
  minRemainingForPrimaryMs?: number;
  timeoutMsBreaker?: number;
}

function withTimeout<T>(promise: Promise<T>, ms: number, timeoutMsg: string): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(timeoutMsg)), ms);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => {
    if (timer) clearTimeout(timer);
  });
}

export async function submitWithInbox(
  deps: InboxSubmitDeps,
  input: InboxSubmitInput
): Promise<InboxAck> {
  const normalizedKey = validateAndNormalizeKey(input.key);
  const validatedKind = validateKind(input.kind);
  // 대상 id 는 없거나(null) 비공백 문자열 — 공백 키는 재생기의 대상 순서 판정을 깨뜨린다
  if (input.targetId != null && (typeof input.targetId !== "string" || input.targetId.trim() === "")) {
    throw new DsInboxInputError("Invalid inbox targetId");
  }
  const payloadHash = canonicalPayloadHash(input.body);

  const minRemaining = deps.minRemainingForPrimaryMs ?? INBOX_MIN_REMAINING_FOR_PRIMARY_MS;
  const remaining = deps.remainingMs ? deps.remainingMs() : minRemaining;

  let breakerOpen = false;
  const isBreakerOpenFn = deps.isBreakerOpen;
  if (isBreakerOpenFn) {
    try {
      const breakerTimeout = deps.timeoutMsBreaker ?? 500;
      const breakerPromise = Promise.resolve().then(() => isBreakerOpenFn());
      breakerPromise.catch(() => undefined);
      breakerOpen = await withTimeout(breakerPromise, breakerTimeout, "BREAKER_TIMEOUT");
    } catch {
      breakerOpen = true;
    }
  }

  const shouldTryPrimary = remaining >= minRemaining && !breakerOpen;

  if (shouldTryPrimary) {
    const primaryTimeout = deps.timeoutMsPrimary ?? INBOX_PRIMARY_TIMEOUT_MS;
    try {
      const primaryPromise = Promise.resolve().then(() =>
        deps.primary({ key: normalizedKey, payloadHash })
      );
      primaryPromise.catch(() => undefined);

      const primaryRes = await withTimeout(primaryPromise, primaryTimeout, "PRIMARY_TIMEOUT");
      if (!primaryRes?.receivedAt) {
        throw new Error("PRIMARY_MISSING_RECEIVED_AT");
      }
      return {
        ok: true,
        id: normalizedKey,
        mode: "primary",
        receivedAt: primaryRes.receivedAt,
      };
    } catch (err: unknown) {
      if (isBusinessError(err)) {
        throw err;
      }
    }
  }

  const writeTimeout = deps.timeoutMsWrite ?? INBOX_WRITE_TIMEOUT_MS;

  const performInboxWrite = async (): Promise<{ outcome: "created" | "same" | "diff"; receivedAt: string }> => {
    let payloadEnc: string;
    try {
      const encryptPromise = Promise.resolve().then(() => deps.encrypt(JSON.stringify(input.body)));
      encryptPromise.catch(() => undefined);
      payloadEnc = await encryptPromise;
    } catch {
      throw new DsUnavailableError("DS_UNAVAILABLE", "Failed to encrypt inbox payload");
    }

    const row = {
      id: normalizedKey,
      kind: validatedKind,
      payloadHash,
      payloadEnc,
      refRaw: input.refRaw ?? null,
      targetId: input.targetId ?? null,
      verified: input.verified ?? false,
    };

    if (deps.side === "pg") {
      if (!deps.pg) {
        throw new DsUnavailableError("DS_INBOX_UNAVAILABLE", "PG inbox client not provided");
      }
      return await insertComparePg(deps.pg, row);
    }
    if (deps.side === "fs") {
      if (!deps.fs) {
        throw new DsUnavailableError("DS_INBOX_UNAVAILABLE", "FS inbox db not provided");
      }
      return await insertCompareFs(deps.fs, row, { serverNow: deps.serverNow });
    }
    throw new DsUnavailableError("DS_INBOX_UNAVAILABLE", `Unknown inbox side: ${deps.side}`);
  };

  let writeRes: { outcome: "created" | "same" | "diff"; receivedAt: string };
  try {
    writeRes = await withTimeout(performInboxWrite(), writeTimeout, "INBOX_WRITE_TIMEOUT");
  } catch (err: unknown) {
    if (err instanceof DsUnavailableError) throw err;
    throw new DsUnavailableError("DS_UNAVAILABLE", "Inbox write failed");
  }

  if (writeRes.outcome === "diff") {
    if (deps.onKeyReused) {
      deps.onKeyReused({ id: normalizedKey, kind: validatedKind });
    }
    throw new DsKeyReusedError(normalizedKey, validatedKind);
  }

  return {
    ok: true,
    id: normalizedKey,
    mode: "inbox",
    receivedAt: writeRes.receivedAt,
  };
}
