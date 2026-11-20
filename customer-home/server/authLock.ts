import { createHash } from "node:crypto";
import { TRPCError } from "@trpc/server";
import { firestore } from "./_core/firestore.js";
import { isTest } from "./_core/env.js";

export type LockKind = "otp" | "pw";
export const LOCK_FAILS_PER_STAGE = 5;
export const LOCK_DURATIONS_MS = [5 * 60_000, 10 * 60_000, 30 * 60_000] as const;
export const LOCK_IDLE_RESET_MS = 24 * 60 * 60_000;
export const MFA_CODE_MISMATCH = "MFA_CODE_MISMATCH";
export type LockDoc = {
  kind: LockKind; subjectHash: string; openId: string | null; emailMasked: string | null;
  fails: number; stage: number; lockedUntil: number | null; lastFailAt: number | null; updatedAt: number;
};
export type Reservation = { id: string; stage: number; lockedNow: boolean };

const memoryLocks = new Map<string, LockDoc>();

export const lockDocId = (kind: LockKind, subject: string): string => `${kind}_${createHash("sha256").update(subject).digest("hex")}`;

const maskEmail = (email: string): string => {
  const at = email.indexOf("@");
  return at > 0 ? `${email[0]}***@${email.slice(at + 1)}` : `${email.slice(0, 1)}***`;
};

function checkAndAdvance(doc: LockDoc, now: number, meta?: { openId?: string; email?: string }): { lockedNow: boolean } {
  if (doc.stage >= 1 && doc.stage <= 3 && (!doc.lockedUntil || now >= doc.lockedUntil) && doc.lastFailAt && now - doc.lastFailAt > LOCK_IDLE_RESET_MS) {
    doc.fails = 0; doc.stage = 0; doc.lockedUntil = null;
  }
  if (doc.stage === 4) throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "보안을 위해 잠겼습니다. 관리자에게 문의하세요." });
  if (doc.lockedUntil && doc.lockedUntil > now) {
    const mins = Math.max(1, Math.ceil((doc.lockedUntil - now) / 60_000));
    throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: `인증 시도가 너무 많아 잠겼습니다. ${mins}분 뒤 다시 시도하세요.` });
  }
  doc.fails += 1; doc.lastFailAt = now; doc.updatedAt = now;
  if (meta?.openId) doc.openId = meta.openId;
  if (meta?.email) doc.emailMasked = maskEmail(meta.email);
  let lockedNow = false;
  if (doc.fails >= LOCK_FAILS_PER_STAGE) {
    doc.stage += 1; doc.fails = 0;
    doc.lockedUntil = doc.stage <= 3 ? now + LOCK_DURATIONS_MS[doc.stage - 1] : null;
    lockedNow = true;
  }
  return { lockedNow };
}

function initDoc(kind: LockKind, subject: string, now: number, meta?: { openId?: string; email?: string }): LockDoc {
  return {
    kind, subjectHash: createHash("sha256").update(subject).digest("hex"),
    openId: meta?.openId ?? null, emailMasked: meta?.email ? maskEmail(meta.email) : null,
    fails: 0, stage: 0, lockedUntil: null, lastFailAt: null, updatedAt: now,
  };
}

export async function reserveAttempt(kind: LockKind, subject: string, meta?: { openId?: string; email?: string }, now: number = Date.now()): Promise<Reservation> {
  const id = lockDocId(kind, subject);
  if (isTest()) {
    const doc = memoryLocks.get(id) ?? initDoc(kind, subject, now, meta);
    const { lockedNow } = checkAndAdvance(doc, now, meta);
    memoryLocks.set(id, doc);
    return { id, stage: doc.stage, lockedNow };
  }
  return await firestore.runTransaction(async (tx) => {
    const ref = firestore.collection("authLocks").doc(id);
    const snap = await tx.get(ref);
    const doc: LockDoc = snap.exists ? (snap.data() as LockDoc) : initDoc(kind, subject, now, meta);
    const { lockedNow } = checkAndAdvance(doc, now, meta);
    tx.set(ref, doc);
    return { id, stage: doc.stage, lockedNow };
  });
}

function applyRefund(doc: LockDoc, r: Reservation, now: number) {
  if (r.lockedNow) {
    doc.stage = Math.max(0, doc.stage - 1); doc.lockedUntil = null; doc.fails = LOCK_FAILS_PER_STAGE - 1;
  } else { doc.fails = Math.max(0, doc.fails - 1); }
  doc.updatedAt = now;
}

export async function refundAttempt(r: Reservation, now: number = Date.now()): Promise<void> {
  if (isTest()) {
    const doc = memoryLocks.get(r.id);
    if (doc) { applyRefund(doc, r, now); memoryLocks.set(r.id, doc); }
    return;
  }
  await firestore.runTransaction(async (tx) => {
    const ref = firestore.collection("authLocks").doc(r.id);
    const snap = await tx.get(ref);
    if (!snap.exists) return;
    const doc = snap.data() as LockDoc;
    applyRefund(doc, r, now);
    tx.set(ref, doc);
  });
}

export async function recordSuccess(kind: LockKind, subject: string): Promise<void> {
  const id = lockDocId(kind, subject);
  if (isTest()) { memoryLocks.delete(id); return; }
  await firestore.collection("authLocks").doc(id).delete();
}

// AUTHLOCKUI1: 관리자 목록용. 4단계·지금 잠김·24시간 안 실패 기록만 돌려준다(24시간 무실패 기록은 다음 시도 때 checkAndAdvance 가 0단계로 되돌리므로 목록에서 뺀다). 잠그는 판정은 바꾸지 않는다
function isListable(d: LockDoc, now: number): boolean {
  if (d.stage >= 4) return true;
  if (d.lockedUntil != null && d.lockedUntil > now) return true;
  return d.lastFailAt != null && now - d.lastFailAt <= LOCK_IDLE_RESET_MS;
}

export async function listLocks(now: number = Date.now()): Promise<Array<LockDoc & { id: string }>> {
  if (isTest()) {
    const list: Array<LockDoc & { id: string }> = [];
    memoryLocks.forEach((doc, id) => { if (doc.stage >= 1 && isListable(doc, now)) list.push({ ...doc, id }); });
    return list.sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 200);
  }
  const snap = await firestore.collection("authLocks").where("stage", ">=", 1).limit(200).get();
  const list = snap.docs.map((d) => ({ ...(d.data() as LockDoc), id: d.id })).filter((d) => isListable(d, now));
  return list.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)).slice(0, 200);
}

export async function unlock(id: string): Promise<LockDoc | null> {
  if (isTest()) {
    const prev = memoryLocks.get(id) ?? null;
    if (prev) memoryLocks.delete(id);
    return prev;
  }
  return await firestore.runTransaction(async (tx) => {
    const ref = firestore.collection("authLocks").doc(id);
    const snap = await tx.get(ref);
    if (!snap.exists) return null;
    const prev = snap.data() as LockDoc;
    tx.delete(ref);
    return prev;
  });
}

export const isMfaCodeMismatch = (err: unknown): boolean => (err as any)?.cause?.message === MFA_CODE_MISMATCH;

export async function withOtpLock<T>(openId: string, fn: () => Promise<T>, hooks: { onLocked: (stage: number) => Promise<void> }): Promise<T> {
  const r = await reserveAttempt("otp", openId, { openId });
  try {
    const out = await fn();
    await recordSuccess("otp", openId);
    return out;
  } catch (e) {
    if (isMfaCodeMismatch(e)) {
      if (r.lockedNow) await hooks.onLocked(r.stage);
    } else {
      await refundAttempt(r);
    }
    throw e;
  }
}

export const resetAuthLocksForTests = () => { memoryLocks.clear(); pwLockCache.clear(); };
export const getLockDocForTests = (id: string) => memoryLocks.get(id) ?? null;

const pwLockCache = new Map<string, { at: number; start: number | null }>();
export const PW_LOCK_CACHE_MS = 60_000;
export const pwSubject = (email: string): string => email.trim().toLowerCase();

export async function getActivePwLockStart(email: string | null | undefined, now: number = Date.now()): Promise<number | null> {
  if (!email || !email.trim()) return null;
  const id = lockDocId("pw", pwSubject(email));
  const checkLocked = (d: LockDoc | null | undefined): number | null => {
    if (!d) return null;
    if (d.stage === 4 || (d.lockedUntil != null && d.lockedUntil > now)) return d.lastFailAt ?? null;
    return null;
  };
  if (isTest()) return checkLocked(memoryLocks.get(id));
  const cached = pwLockCache.get(id);
  if (cached && now - cached.at < PW_LOCK_CACHE_MS) return cached.start;
  try {
    const snap = await firestore.collection("authLocks").doc(id).get();
    const doc = snap.exists ? (snap.data() as LockDoc) : null;
    const start = checkLocked(doc);
    pwLockCache.set(id, { at: now, start });
    return start;
  } catch {
    return null;
  }
}

export async function setLockOpenId(id: string, openId: string): Promise<void> {
  if (isTest()) {
    const doc = memoryLocks.get(id);
    if (doc) doc.openId = openId;
    return;
  }
  await firestore.collection("authLocks").doc(id).set({ openId }, { merge: true });
}

export const forgetPwLockCache = (id: string) => { pwLockCache.delete(id); };
