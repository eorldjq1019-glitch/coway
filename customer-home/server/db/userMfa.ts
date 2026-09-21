import { firestore } from "../_core/firestore.js";
import { Timestamp } from "firebase-admin/firestore";
import { encryptSensitiveData, decryptSensitiveData } from "../_core/sensitiveEnvelope.js";
import { isTest } from "../_core/env.js";
import { createAuditLog } from "./admin.users.js";
import { checkDelta, verifyAndConsumeBackupCode } from "../_core/mfa.js";
import { TRPCError } from "@trpc/server";

export interface UserMfaRecord {
  secretEnc: { cipherText: string; iv: string; authTag: string; last4?: string };
  enabled: boolean;
  verifiedAt?: Date | null;
  backupCodeHashes: string[];
  updatedAt: Date;
  lastTotpCounter?: number;
}

const memoryMfaStore = new Map<string, UserMfaRecord>();

export function clearMemoryMfaStore() {
  memoryMfaStore.clear();
}
export function setMemoryMfaRecord(openId: string, record: UserMfaRecord) { memoryMfaStore.set(openId, record); }

export async function logMfaAudit(input: {
  actorId: string; actorEmail: string | null; action: string;
  entityType: string; entityId: string; entityLabel?: string; beforeJson?: any; afterJson?: any;
}): Promise<void> {
  if (isTest()) return;
  await createAuditLog(input).catch((e) => console.warn(e));
}

export async function getUserMfa(openId: string): Promise<UserMfaRecord | null> {
  if (isTest()) return memoryMfaStore.get(openId) || null;
  const snap = await firestore.collection("users").where("openId", "==", openId).limit(1).get();
  if (!snap.empty) {
    const data = snap.docs[0]!.data();
    if (data?.mfa) {
      const mfa = data.mfa;
      return {
        ...mfa,
        verifiedAt: mfa.verifiedAt?.toDate ? mfa.verifiedAt.toDate() : mfa.verifiedAt,
        updatedAt: mfa.updatedAt?.toDate ? mfa.updatedAt.toDate() : (mfa.updatedAt || new Date()),
      };
    }
  }
  return null;
}

async function getUserDoc(openId: string) {
  const snap = await firestore.collection("users").where("openId", "==", openId).limit(1).get();
  if (snap.empty) throw new Error(`[userMfa] User not found for openId: ${openId}`);
  return snap.docs[0];
}

export async function saveUserMfaEnrollment(openId: string, secret: string, backupCodeHashes: string[]): Promise<void> {
  const enc = encryptSensitiveData(secret), now = new Date();
  const mfaRecord: UserMfaRecord = {
    secretEnc: { cipherText: enc.cipherText, iv: enc.iv, authTag: enc.authTag, last4: enc.last4 },
    enabled: false, verifiedAt: null, backupCodeHashes, updatedAt: now,
  };
  if (isTest()) { memoryMfaStore.set(openId, mfaRecord); return; }
  const doc = await getUserDoc(openId);
  await doc?.ref.update({ mfa: { ...mfaRecord, updatedAt: Timestamp.fromDate(now) }, mfaEnabled: false });
}

export async function confirmUserMfa(openId: string, lastTotpCounter?: number): Promise<void> {
  const now = new Date();
  if (isTest()) {
    const existing = memoryMfaStore.get(openId);
    if (existing) {
      existing.enabled = true; existing.verifiedAt = now; existing.updatedAt = now;
      if (lastTotpCounter !== undefined) existing.lastTotpCounter = lastTotpCounter;
      memoryMfaStore.set(openId, existing);
    }
    return;
  }
  const doc = await getUserDoc(openId);
  const updateData: Record<string, any> = {
    "mfa.enabled": true, "mfa.verifiedAt": Timestamp.fromDate(now), "mfa.updatedAt": Timestamp.fromDate(now), mfaEnabled: true,
  };
  if (lastTotpCounter !== undefined) updateData["mfa.lastTotpCounter"] = lastTotpCounter;
  await doc?.ref.update(updateData);
}

export async function updateUserMfaTotpCounter(openId: string, lastTotpCounter: number): Promise<void> {
  const now = new Date();
  if (isTest()) {
    const existing = memoryMfaStore.get(openId);
    if (existing) { existing.lastTotpCounter = lastTotpCounter; existing.updatedAt = now; memoryMfaStore.set(openId, existing); }
    return;
  }
  const doc = await getUserDoc(openId);
  await doc?.ref.update({ "mfa.lastTotpCounter": lastTotpCounter, "mfa.updatedAt": Timestamp.fromDate(now) });
}

export async function consumeUserBackupCode(openId: string, remainingHashedCodes: string[]): Promise<void> {
  const now = new Date();
  if (isTest()) {
    const existing = memoryMfaStore.get(openId);
    if (existing) { existing.backupCodeHashes = remainingHashedCodes; existing.updatedAt = now; memoryMfaStore.set(openId, existing); }
    return;
  }
  const doc = await getUserDoc(openId);
  await doc?.ref.update({ "mfa.backupCodeHashes": remainingHashedCodes, "mfa.updatedAt": Timestamp.fromDate(now) });
}

export async function replaceUserBackupCodes(openId: string, backupCodeHashes: string[]): Promise<void> {
  const now = new Date();
  if (isTest()) {
    const existing = memoryMfaStore.get(openId);
    if (existing) { existing.backupCodeHashes = backupCodeHashes; existing.updatedAt = now; memoryMfaStore.set(openId, existing); }
    return;
  }
  const doc = await getUserDoc(openId);
  await doc?.ref.update({ "mfa.backupCodeHashes": backupCodeHashes, "mfa.updatedAt": Timestamp.fromDate(now) });
}

export async function disableUserMfa(openId: string): Promise<void> {
  if (isTest()) { memoryMfaStore.delete(openId); return; }
  const doc = await getUserDoc(openId);
  await doc?.ref.update({ mfa: null, mfaEnabled: false });
}

export function getDecryptedMfaSecret(mfa: UserMfaRecord): string {
  return decryptSensitiveData(mfa.secretEnc);
}

function applyVerifyLogic(
  cleanToken: string,
  mfa: { secretEnc: any; lastTotpCounter?: number; backupCodeHashes: string[] },
  options?: { invalidErrorMessage?: string; mode?: "all" | "totp_only" }
): { ok: boolean; usedBackup: boolean; lastTotpCounter?: number; remainingHashedCodes?: string[]; errorMsg?: string } {
  const secret = decryptSensitiveData(mfa.secretEnc);
  if (/^\d{6}$/.test(cleanToken)) {
    const delta = checkDelta(cleanToken, secret);
    if (delta && delta.valid) {
      if (mfa.lastTotpCounter !== undefined && delta.counter <= mfa.lastTotpCounter) {
        return { ok: false, usedBackup: false, errorMsg: "이미 사용된 인증번호입니다. 다음 번호를 기다려주세요." };
      }
      return { ok: true, usedBackup: false, lastTotpCounter: delta.counter };
    }
  }
  if (options?.mode === "totp_only") {
    return { ok: false, usedBackup: false, errorMsg: options?.invalidErrorMessage || "인증번호가 일치하지 않습니다." };
  }
  const backupRes = verifyAndConsumeBackupCode(cleanToken, mfa.backupCodeHashes || []);
  if (backupRes.valid) {
    return { ok: true, usedBackup: true, remainingHashedCodes: backupRes.remainingHashedCodes };
  }
  return { ok: false, usedBackup: false, errorMsg: options?.invalidErrorMessage || "인증번호 또는 백업 코드가 일치하지 않습니다." };
}


export async function verifyAndConsumeMfaTokenAtomic(
  openId: string,
  token: string,
  options?: { invalidErrorMessage?: string; mode?: "all" | "totp_only" }
): Promise<{ success: boolean; usedBackup: boolean; remainingCodesCount: number }> {
  const cleanToken = token.trim();
  const userQuery = firestore.collection("users").where("openId", "==", openId).limit(1);
  return await firestore.runTransaction(async (tx) => {
    const snap = await tx.get(userQuery);
    if (snap.empty) throw new TRPCError({ code: "BAD_REQUEST", message: "MFA가 활성화되어 있지 않습니다." });
    const docSnap = snap.docs[0]!;
    const userRef = docSnap.ref;
    const mfa = docSnap.data()?.mfa;
    if (!mfa || !mfa.enabled) throw new TRPCError({ code: "BAD_REQUEST", message: "MFA가 활성화되어 있지 않습니다." });
    const res = applyVerifyLogic(cleanToken, mfa, options);
    if (!res.ok) throw new TRPCError({ code: "BAD_REQUEST", message: res.errorMsg });
    const updateData: Record<string, unknown> = { "mfa.updatedAt": Timestamp.fromDate(new Date()) };
    if (res.usedBackup) updateData["mfa.backupCodeHashes"] = res.remainingHashedCodes;
    else updateData["mfa.lastTotpCounter"] = res.lastTotpCounter;
    tx.update(userRef, updateData);
    const count = res.usedBackup ? (res.remainingHashedCodes?.length ?? 0) : (mfa.backupCodeHashes?.length ?? 0);
    return { success: true, usedBackup: res.usedBackup, remainingCodesCount: count };
  });
}
