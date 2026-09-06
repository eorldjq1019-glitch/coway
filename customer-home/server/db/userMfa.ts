import { firestore } from "../_core/firestore.js";
import { Timestamp } from "firebase-admin/firestore";
import { encryptSensitiveData, decryptSensitiveData } from "../_core/sensitiveEnvelope.js";
import { isTest } from "../_core/env.js";

import { createAuditLog } from "./admin.users.js";

export interface UserMfaRecord {
  secretEnc: {
    cipherText: string;
    iv: string;
    authTag: string;
    last4?: string;
  };
  enabled: boolean;
  verifiedAt?: Date | null;
  backupCodeHashes: string[];
  updatedAt: Date;
  lastTotpCounter?: number;
}

// In-memory test store fallback
const memoryMfaStore = new Map<string, UserMfaRecord>();

export function clearMemoryMfaStore() { memoryMfaStore.clear(); }
export function setMemoryMfaRecord(openId: string, record: UserMfaRecord) { memoryMfaStore.set(openId, record); }

export async function logMfaAudit(input: {
  actorId: string;
  actorEmail: string | null;
  action: string;
  entityType: string;
  entityId: string;
  beforeJson?: any;
  afterJson?: any;
}): Promise<void> {
  if (isTest()) return;
  await createAuditLog(input).catch((e) => console.warn(e));
}

export async function getUserMfa(openId: string): Promise<UserMfaRecord | null> {
  if (isTest()) {
    return memoryMfaStore.get(openId) || null;
  }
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

export async function saveUserMfaEnrollment(
  openId: string,
  secret: string,
  backupCodeHashes: string[]
): Promise<void> {
  const enc = encryptSensitiveData(secret);
  const now = new Date();
  const mfaRecord: UserMfaRecord = {
    secretEnc: {
      cipherText: enc.cipherText,
      iv: enc.iv,
      authTag: enc.authTag,
      last4: enc.last4,
    },
    enabled: false,
    verifiedAt: null,
    backupCodeHashes,
    updatedAt: now,
  };

  if (isTest()) {
    memoryMfaStore.set(openId, mfaRecord);
    return;
  }

  const doc = await getUserDoc(openId);
  await doc?.ref.update({
    mfa: { ...mfaRecord, updatedAt: Timestamp.fromDate(now) },
    mfaEnabled: false,
  });
}

export async function confirmUserMfa(openId: string): Promise<void> {
  const now = new Date();
  if (isTest()) {
    const existing = memoryMfaStore.get(openId);
    if (existing) {
      existing.enabled = true;
      existing.verifiedAt = now;
      existing.updatedAt = now;
      memoryMfaStore.set(openId, existing);
    }
    return;
  }

  const doc = await getUserDoc(openId);
  await doc?.ref.update({
    "mfa.enabled": true,
    "mfa.verifiedAt": Timestamp.fromDate(now),
    "mfa.updatedAt": Timestamp.fromDate(now),
    mfaEnabled: true,
  });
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
  if (isTest()) {
    memoryMfaStore.delete(openId);
    return;
  }

  const doc = await getUserDoc(openId);
  await doc?.ref.update({
    mfa: null,
    mfaEnabled: false,
  });
}

export function getDecryptedMfaSecret(mfa: UserMfaRecord): string {
  return decryptSensitiveData(mfa.secretEnc);
}

