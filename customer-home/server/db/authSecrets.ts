import { firestore } from "../_core/firestore.js";
import { Timestamp, FieldValue } from "firebase-admin/firestore";
import { encryptSensitiveData, decryptSensitiveData } from "../_core/sensitiveEnvelope.js";
import * as envMod from "../_core/env.js";
const isTest = () => { try { return typeof (envMod as any).isTest === "function" ? (envMod as any).isTest() : Boolean((envMod as any).ENV?.isTestEnv); } catch { return false; } };
import { checkDelta, verifyAndConsumeBackupCode } from "../_core/mfa.js";
import { TRPCError } from "@trpc/server"; import { MFA_CODE_MISMATCH } from "../authLock.js";

export interface MfaSlot {
  secretEnc: { cipherText: string; iv: string; authTag: string; last4?: string };
  backupCodeHashes: string[]; lastTotpCounter?: number; verifiedAt?: any; createdAt?: any; updatedAt?: any;
}
export interface UserMfaRecord {
  secretEnc: { cipherText: string; iv: string; authTag: string; last4?: string };
  enabled: boolean; verifiedAt?: Date | null; backupCodeHashes: string[]; updatedAt: Date; lastTotpCounter?: number;
}
export const memorySecretsStore = new Map<string, { active: MfaSlot | null; pending: MfaSlot | null; updatedAt: Date }>();
export function clearMemoryMfaStore() { memorySecretsStore.clear(); }
export function setMemoryMfaRecord(openId: string, record: UserMfaRecord) {
  const slot: MfaSlot = { secretEnc: record.secretEnc, backupCodeHashes: record.backupCodeHashes, lastTotpCounter: record.lastTotpCounter, verifiedAt: record.verifiedAt, createdAt: record.updatedAt };
  const store = record.enabled !== false ? { active: slot, pending: null } : { active: null, pending: slot };
  memorySecretsStore.set(openId, { ...store, updatedAt: record.updatedAt || new Date() });
}
export function validateMfaSlot(slot: any, slotName: "active" | "pending", openId: string): slot is MfaSlot {
  const s = slot?.secretEnc;
  const bad = !slot || typeof slot !== "object" || !s || typeof s !== "object" ||
    typeof s.cipherText !== "string" || !s.cipherText.trim() || typeof s.iv !== "string" || !s.iv.trim() || typeof s.authTag !== "string" || !s.authTag.trim() ||
    !Array.isArray(slot.backupCodeHashes) || !slot.backupCodeHashes.every((h: any) => typeof h === "string" && h.trim()) ||
    (slot.lastTotpCounter !== undefined && (!Number.isSafeInteger(slot.lastTotpCounter) || slot.lastTotpCounter < 0));
  if (bad) { console.error(`[authSecrets] ${openId}: authSecrets 형식 오류(${slotName})`); return false; }
  return true;
}
export async function findUserDocHelper(tx: any | null, openId: string) {
  const col = firestore.collection("users"), q = col.where("openId", "==", openId).limit(1);
  const snap = tx ? await tx.get(q) : await q.get();
  if (!snap.empty) return snap.docs[0];
  const byId = col.doc(openId), dSnap = tx ? await tx.get(byId) : await byId.get();
  return dSnap.exists ? dSnap : null;
}
export async function readAuthSecretsRecord(openId: string, tx?: any) {
  const secretRef = firestore.collection("authSecrets").doc(openId);
  const secretSnap = tx ? await tx.get(secretRef) : await secretRef.get(), uDoc = await findUserDocHelper(tx || null, openId);
  if (secretSnap.exists) {
    const d = secretSnap.data() || {};
    let active: MfaSlot | null = null, pending: MfaSlot | null = null, activeInvalid = false, pendingInvalid = false;
    if (d.active != null) { if (validateMfaSlot(d.active, "active", openId)) active = d.active; else activeInvalid = true; }
    if (d.pending != null) { if (validateMfaSlot(d.pending, "pending", openId)) pending = d.pending; else pendingInvalid = true; }
    return { active, pending, exists: true, activeInvalid, pendingInvalid, userDoc: uDoc, updatedAt: d.updatedAt };
  }
  if (isTest()) {
    const mem = memorySecretsStore.get(openId);
    if (mem) return { active: mem.active, pending: mem.pending, exists: true, userDoc: uDoc, updatedAt: mem.updatedAt };
  }
  if (uDoc && uDoc.data()?.mfa != null) {
    const m = uDoc.data().mfa, isAct = m.enabled === true;
    if (validateMfaSlot(m, isAct ? "active" : "pending", openId)) return { active: isAct ? m : null, pending: isAct ? null : m, exists: false, userDoc: uDoc, updatedAt: m.updatedAt };
    return { active: null, pending: null, exists: false, [isAct ? "activeInvalid" : "pendingInvalid"]: true, userDoc: uDoc, updatedAt: m.updatedAt };
  }
  return { active: null, pending: null, exists: false, userDoc: uDoc };
}
export function sanitizeUserRecord<T extends Record<string, any>>(user: T): T {
  const copy: any = { ...user };
  if (user.mfa) { copy.mfaBackupRemaining = Array.isArray(user.mfa.backupCodeHashes) ? user.mfa.backupCodeHashes.length : undefined; copy.mfaEnabled = Boolean(user.mfa.enabled); }
  else { copy.mfaEnabled = Boolean(user.mfaEnabled); }
  if (isTest()) {
    const mem = memorySecretsStore.get(user.openId || user.id);
    if (mem) { copy.mfaEnabled = Boolean(mem.active); copy.mfaBackupRemaining = mem.active ? (mem.active.backupCodeHashes?.length ?? 0) : 0; }
  }
  delete copy.mfa; return copy;
}
export async function deleteAuthSecretsDoc(openId: string): Promise<void> {
  await firestore.collection("authSecrets").doc(openId).delete().catch((e) => console.warn("[authSecrets] delete failed:", e));
}
export function applyVerifyLogic(
  cleanToken: string, slot: { secretEnc: any; lastTotpCounter?: number; backupCodeHashes: string[] },
  options?: { invalidErrorMessage?: string; mode?: "all" | "totp_only" }
) {
  let secret: string;
  try { secret = decryptSensitiveData(slot.secretEnc); } catch { return { ok: false, usedBackup: false, errorMsg: "비밀키 복호화 실패" }; }
  if (/^\d{6}$/.test(cleanToken)) {
    const delta = checkDelta(cleanToken, secret);
    if (delta && delta.valid) {
      if (slot.lastTotpCounter !== undefined && delta.counter <= slot.lastTotpCounter) return { ok: false, usedBackup: false, errorMsg: "이미 사용된 인증번호입니다. 다음 번호를 기다려주세요." };
      return { ok: true, usedBackup: false, lastTotpCounter: delta.counter };
    }
  }
  if (options?.mode === "totp_only") return { ok: false, usedBackup: false, errorMsg: options?.invalidErrorMessage || "인증번호가 일치하지 않습니다." };
  const backupRes = verifyAndConsumeBackupCode(cleanToken, slot.backupCodeHashes || []);
  if (backupRes.valid) return { ok: true, usedBackup: true, remainingHashedCodes: backupRes.remainingHashedCodes };
  return { ok: false, usedBackup: false, errorMsg: options?.invalidErrorMessage || "인증번호 또는 백업 코드가 일치하지 않습니다." };
}

export async function getUserMfa(openId: string): Promise<UserMfaRecord | null> {
  if (isTest()) {
    const mem = memorySecretsStore.get(openId);
    if (!mem) return null;
    const s = mem.active || mem.pending;
    if (!s) return null;
    return { secretEnc: s.secretEnc, enabled: Boolean(mem.active), verifiedAt: s.verifiedAt, backupCodeHashes: s.backupCodeHashes, updatedAt: mem.updatedAt || new Date(), lastTotpCounter: s.lastTotpCounter };
  }
  try {
    const r = await readAuthSecretsRecord(openId);
    const s = r.active || (!r.activeInvalid ? r.pending : null);
    if (!s || (s === r.active && r.activeInvalid) || (s === r.pending && r.pendingInvalid)) return null;
    return { secretEnc: s.secretEnc, enabled: Boolean(r.active), verifiedAt: s.verifiedAt?.toDate ? s.verifiedAt.toDate() : s.verifiedAt, backupCodeHashes: s.backupCodeHashes, updatedAt: r.updatedAt?.toDate ? r.updatedAt.toDate() : (r.updatedAt || new Date()), lastTotpCounter: s.lastTotpCounter };
  } catch { return null; }
}

export async function verifyAndConsumeMfaTokenAtomicCore(
  openId: string, cleanToken: string, tx: any, options?: { invalidErrorMessage?: string; mode?: "all" | "totp_only" }
): Promise<{ success: boolean; usedBackup: boolean; remainingCodesCount: number }> {
  const r = await readAuthSecretsRecord(openId, tx);
  if (r.activeInvalid) throw new TRPCError({ code: "BAD_REQUEST", message: "2단계 인증 정보를 확인할 수 없습니다. 관리자에게 초기화를 요청하세요." });
  if (!r.active) throw new TRPCError({ code: "BAD_REQUEST", message: "MFA가 활성화되어 있지 않습니다." });
  const res = applyVerifyLogic(cleanToken, r.active, options);
  if (!res.ok) throw new TRPCError({ code: "BAD_REQUEST", message: res.errorMsg, cause: new Error(MFA_CODE_MISMATCH) });
  const now = Timestamp.fromDate(new Date()), uDoc = r.userDoc;
  const updatedActive: MfaSlot = { ...r.active, ...(res.usedBackup ? { backupCodeHashes: res.remainingHashedCodes ?? [] } : { lastTotpCounter: res.lastTotpCounter }) };
  tx.set(firestore.collection("authSecrets").doc(openId), { active: updatedActive, pending: r.pending ?? null, updatedAt: now });
  if (uDoc?.ref) tx.update(uDoc.ref, { mfa: FieldValue.delete(), mfaEnabled: true, mfaBackupRemaining: updatedActive.backupCodeHashes.length, updatedAt: now });
  return { success: true, usedBackup: res.usedBackup, remainingCodesCount: res.usedBackup ? (res.remainingHashedCodes?.length ?? 0) : (r.active.backupCodeHashes?.length ?? 0) };
}
export async function confirmPendingMfaAtomic(openId: string, token: string): Promise<{ success: boolean }> {
  const cleanToken = token.trim();
  if (!cleanToken) throw new TRPCError({ code: "BAD_REQUEST", message: "인증번호가 일치하지 않습니다." });
  const newActive = await firestore.runTransaction(async (tx: any) => {
    const r = await readAuthSecretsRecord(openId, tx);
    if (r.activeInvalid) throw new TRPCError({ code: "BAD_REQUEST", message: "2단계 인증 정보를 확인할 수 없습니다. 관리자에게 초기화를 요청하세요." });
    if (r.pendingInvalid || !r.pending) throw new TRPCError({ code: "BAD_REQUEST", message: r.active ? "이미 MFA가 활성화된 계정입니다." : "MFA 등록 정보를 찾을 수 없습니다." });
    const secret = decryptSensitiveData(r.pending.secretEnc), delta = checkDelta(cleanToken, secret);
    if (!delta || !delta.valid) throw new TRPCError({ code: "BAD_REQUEST", message: "인증번호가 일치하지 않습니다." });
    if (r.pending.lastTotpCounter !== undefined && delta.counter <= r.pending.lastTotpCounter) throw new TRPCError({ code: "BAD_REQUEST", message: "이미 사용된 인증번호입니다. 다음 번호를 기다려주세요." });
    const now = Timestamp.fromDate(new Date()), uDoc = r.userDoc, act = { ...r.pending, lastTotpCounter: delta.counter, verifiedAt: now };
    tx.set(firestore.collection("authSecrets").doc(openId), { active: act, pending: null, updatedAt: now });
    if (uDoc?.ref) tx.update(uDoc.ref, { mfa: FieldValue.delete(), mfaEnabled: true, mfaBackupRemaining: act.backupCodeHashes?.length ?? 0, updatedAt: now });
    return act;
  });
  if (isTest() && newActive) memorySecretsStore.set(openId, { active: newActive, pending: null, updatedAt: new Date() });
  return { success: true };
}
export async function startReenrollmentAtomic(openId: string, currentToken: string | undefined, newSlot: MfaSlot): Promise<{ success: boolean; reenroll: boolean }> {
  const res = await firestore.runTransaction(async (tx: any) => {
    const r = await readAuthSecretsRecord(openId, tx);
    if (r.activeInvalid) throw new TRPCError({ code: "BAD_REQUEST", message: "2단계 인증 정보를 확인할 수 없습니다. 관리자에게 초기화를 요청하세요." });
    const now = Timestamp.fromDate(new Date()), uDoc = r.userDoc;
    if (r.active) {
      if (!currentToken || !currentToken.trim()) throw new TRPCError({ code: "BAD_REQUEST", message: "이미 MFA가 활성화되어 있습니다. 재등록을 위해 현재 인증번호 또는 백업 코드를 입력하세요." });
      const res = applyVerifyLogic(currentToken.trim(), r.active);
      if (!res.ok) throw new TRPCError({ code: "BAD_REQUEST", message: "현재 인증번호 또는 백업 코드가 일치하지 않습니다.", cause: new Error(MFA_CODE_MISMATCH) });
      const updatedActive: MfaSlot = { ...r.active, ...(res.usedBackup ? { backupCodeHashes: res.remainingHashedCodes ?? [] } : { lastTotpCounter: res.lastTotpCounter }) };
      tx.set(firestore.collection("authSecrets").doc(openId), { active: updatedActive, pending: newSlot, updatedAt: now });
      if (uDoc?.ref) tx.update(uDoc.ref, { mfa: FieldValue.delete(), mfaEnabled: true, mfaBackupRemaining: updatedActive.backupCodeHashes.length, updatedAt: now });
      return { reenroll: true, memUp: { active: updatedActive, pending: newSlot } };
    }
    tx.set(firestore.collection("authSecrets").doc(openId), { active: null, pending: newSlot, updatedAt: now });
    if (uDoc?.ref) tx.update(uDoc.ref, { mfa: FieldValue.delete(), mfaEnabled: false, mfaBackupRemaining: 0, updatedAt: now });
    return { reenroll: false, memUp: { active: null, pending: newSlot } };
  });
  if (isTest() && res.memUp) memorySecretsStore.set(openId, { active: res.memUp.active, pending: res.memUp.pending, updatedAt: new Date() });
  return { success: true, reenroll: res.reenroll };
}
export async function regenerateBackupCodesAtomic(openId: string, token: string, newHashes: string[]): Promise<{ success: boolean }> {
  const cleanToken = token.trim();
  if (!cleanToken) throw new TRPCError({ code: "BAD_REQUEST", message: "인증번호를 입력해주세요." });
  const updatedActive = await firestore.runTransaction(async (tx: any) => {
    const r = await readAuthSecretsRecord(openId, tx);
    if (r.activeInvalid) throw new TRPCError({ code: "BAD_REQUEST", message: "2단계 인증 정보를 확인할 수 없습니다. 관리자에게 초기화를 요청하세요." });
    if (!r.active) throw new TRPCError({ code: "BAD_REQUEST", message: "MFA가 활성화되어 있지 않습니다." });
    const res = applyVerifyLogic(cleanToken, r.active, { mode: "totp_only", invalidErrorMessage: "현재 인증번호가 일치하지 않습니다." });
    if (!res.ok) throw new TRPCError({ code: "BAD_REQUEST", message: res.errorMsg, cause: new Error(MFA_CODE_MISMATCH) });
    const now = Timestamp.fromDate(new Date()), uDoc = r.userDoc, act = { ...r.active, backupCodeHashes: newHashes, lastTotpCounter: res.lastTotpCounter };
    tx.set(firestore.collection("authSecrets").doc(openId), { active: act, pending: r.pending ?? null, updatedAt: now });
    if (uDoc?.ref) tx.update(uDoc.ref, { mfa: FieldValue.delete(), mfaEnabled: true, mfaBackupRemaining: act.backupCodeHashes?.length ?? 0, updatedAt: now });
    return act;
  });
  if (isTest() && updatedActive) memorySecretsStore.set(openId, { active: updatedActive, pending: null, updatedAt: new Date() });
  return { success: true };
}

export async function updateActiveSlotAtomic(openId: string, patch: Partial<MfaSlot>): Promise<void> {
  const updated = await firestore.runTransaction(async (tx: any) => {
    const r = await readAuthSecretsRecord(openId, tx);
    if (!r.active) return null;
    const now = Timestamp.fromDate(new Date()), uDoc = r.userDoc, act = { ...r.active, ...patch };
    tx.set(firestore.collection("authSecrets").doc(openId), { active: act, pending: r.pending ?? null, updatedAt: now });
    if (uDoc?.ref) tx.update(uDoc.ref, { mfa: FieldValue.delete(), mfaEnabled: true, mfaBackupRemaining: act.backupCodeHashes?.length ?? 0, updatedAt: now });
    return act;
  });
  if (isTest() && updated) memorySecretsStore.set(openId, { active: updated, pending: null, updatedAt: new Date() });
}
export async function disableUserMfa(openId: string): Promise<void> {
  if (isTest()) { memorySecretsStore.delete(openId); return; }
  await firestore.runTransaction(async (tx: any) => {
    const uDoc = await findUserDocHelper(tx, openId), now = Timestamp.fromDate(new Date());
    tx.set(firestore.collection("authSecrets").doc(openId), { active: null, pending: null, updatedAt: now });
    if (uDoc?.ref) tx.update(uDoc.ref, { mfa: FieldValue.delete(), mfaEnabled: false, mfaBackupRemaining: 0, updatedAt: now });
  });
}
