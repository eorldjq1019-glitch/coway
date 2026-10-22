import { isTest } from "../_core/env.js";
import { firestore } from "../_core/firestore.js";
import { TRPCError } from "@trpc/server";
import { createAuditLog } from "./admin.users.js";
import { decryptSensitiveData, encryptSensitiveData } from "../_core/sensitiveEnvelope.js";
import {
  getUserMfa,
  disableUserMfa,
  clearMemoryMfaStore,
  setMemoryMfaRecord,
  startReenrollmentAtomic,
  updateActiveSlotAtomic,
  verifyAndConsumeMfaTokenAtomicCore,
  regenerateBackupCodesAtomic as authSecretsRegenerateBackupCodes,
  applyVerifyLogic,
  memorySecretsStore,
  type UserMfaRecord,
  type MfaSlot,
} from "./authSecrets.js";

export type { UserMfaRecord, MfaSlot };
export { clearMemoryMfaStore, setMemoryMfaRecord, getUserMfa, disableUserMfa };

export async function verifyAndConsumeMfaTokenAtomic(
  openId: string,
  token: string,
  options?: { invalidErrorMessage?: string; mode?: "all" | "totp_only" }
): Promise<{ success: boolean; usedBackup: boolean; remainingCodesCount: number }> {
  const cleanToken = token.trim();
  if (!cleanToken) throw new TRPCError({ code: "BAD_REQUEST", message: options?.invalidErrorMessage || "인증번호를 입력해주세요." });
  return await firestore.runTransaction(async (tx) => verifyAndConsumeMfaTokenAtomicCore(openId, cleanToken, tx, options));
}

export async function regenerateBackupCodesAtomic(
  openId: string,
  token: string,
  newHashes: string[]
): Promise<{ success: boolean }> {
  return await authSecretsRegenerateBackupCodes(openId, token, newHashes);
}

export async function logMfaAudit(input: {
  actorId: string; actorEmail: string | null; action: string;
  entityType: string; entityId: string; entityLabel?: string; beforeJson?: any; afterJson?: any;
}): Promise<void> {
  if (isTest()) return;
  await createAuditLog(input).catch((e) => console.warn(e));
}

export function getDecryptedMfaSecret(mfa: { secretEnc: any }): string {
  return decryptSensitiveData(mfa.secretEnc);
}

export async function saveUserMfaEnrollment(openId: string, secret: string, backupCodeHashes: string[]): Promise<void> {
  const enc = encryptSensitiveData(secret), now = new Date();
  const slot: MfaSlot = {
    secretEnc: { cipherText: enc.cipherText, iv: enc.iv, authTag: enc.authTag, last4: enc.last4 },
    backupCodeHashes,
    createdAt: now,
  };
  await startReenrollmentAtomic(openId, undefined, slot);
}

export async function confirmUserMfa(openId: string, lastTotpCounter?: number): Promise<void> {
  if (isTest() && memorySecretsStore.has(openId)) {
    const mem = memorySecretsStore.get(openId);
    if (mem?.pending) {
      mem.active = { ...mem.pending, lastTotpCounter, verifiedAt: new Date() };
      mem.pending = null;
      mem.updatedAt = new Date();
    }
    return;
  }
  await updateActiveSlotAtomic(openId, { verifiedAt: new Date(), ...(lastTotpCounter !== undefined ? { lastTotpCounter } : {}) });
}

export async function updateUserMfaTotpCounter(openId: string, lastTotpCounter: number): Promise<void> {
  if (isTest() && memorySecretsStore.has(openId)) {
    const mem = memorySecretsStore.get(openId);
    if (mem?.active) { mem.active.lastTotpCounter = lastTotpCounter; mem.updatedAt = new Date(); }
    return;
  }
  await updateActiveSlotAtomic(openId, { lastTotpCounter });
}

export async function consumeUserBackupCode(openId: string, remainingHashedCodes: string[]): Promise<void> {
  if (isTest() && memorySecretsStore.has(openId)) {
    const mem = memorySecretsStore.get(openId);
    if (mem?.active) { mem.active.backupCodeHashes = remainingHashedCodes; mem.updatedAt = new Date(); }
    return;
  }
  await updateActiveSlotAtomic(openId, { backupCodeHashes: remainingHashedCodes });
}

export async function replaceUserBackupCodes(openId: string, backupCodeHashes: string[]): Promise<void> {
  if (isTest() && memorySecretsStore.has(openId)) {
    const mem = memorySecretsStore.get(openId);
    if (mem?.active) { mem.active.backupCodeHashes = backupCodeHashes; mem.updatedAt = new Date(); }
    return;
  }
  await updateActiveSlotAtomic(openId, { backupCodeHashes });
}
