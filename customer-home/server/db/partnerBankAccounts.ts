import { firestore } from "../_core/firestore.js";
import { Timestamp } from "firebase-admin/firestore";
import { encryptSensitiveData, decryptSensitiveData } from "../_core/sensitiveEnvelope.js";
import { maskName } from "../../shared/pii.js";
import { createAuditLog } from "./admin.js"; import { captureServerError } from "../_core/monitoring.js";
import crypto from "node:crypto";
export const SUPPORTED_BANKS = [
  "국민은행", "신한은행", "우리은행", "하나은행", "농협은행",
  "기업은행", "카카오뱅크", "토스뱅크", "케이뱅크", "SC제일은행", "우체국", "기타"
] as const;
export type SupportedBank = (typeof SUPPORTED_BANKS)[number];
export interface PendingBankAccount {
  requestId: string; bankName: SupportedBank; accountHolder?: string | null; cipherText: string;
  iv: string; authTag: string; last4: string; maskedAccount: string; requestedAt: string;
}
export interface PartnerBankAccountDoc {
  partnerId: string; bankName?: SupportedBank; cipherText?: string; iv?: string; authTag?: string;
  last4?: string; maskedAccount?: string; updatedAt?: Timestamp; accountHolder?: string | null;
  pending?: PendingBankAccount | null; approvedAt?: string | null; approvedBy?: string | null; lastRejectedAt?: string | null;
}
export async function savePartnerBankAccount(
  partnerId: string,
  bankName: SupportedBank,
  accountNumber: string,
  accountHolder?: string
): Promise<{ success: boolean; bankName: SupportedBank; maskedAccount: string; pending: boolean }> {
  const sanitized = accountNumber.replace(/[^0-9-]/g, "");
  const digits = sanitized.replace(/[^0-9]/g, "");
  if (digits.length < 8 || digits.length > 20) {
    throw new Error("계좌번호는 8~20자리 숫자여야 합니다.");
  }
  const enc = encryptSensitiveData(sanitized);
  const maskedAccount = `***-${enc.last4}`;
  const now = new Date().toISOString();
  const requestId = crypto.randomUUID();
  const pendingData: PendingBankAccount = {
    requestId, bankName, accountHolder: accountHolder ? accountHolder.trim() : null,
    cipherText: enc.cipherText, iv: enc.iv, authTag: enc.authTag, last4: enc.last4, maskedAccount, requestedAt: now,
  };
  await firestore.collection("partnerBankAccounts").doc(partnerId).set({ partnerId, pending: pendingData }, { merge: true });
  return { success: true, bankName, maskedAccount, pending: true };
}

export async function getPartnerBankAccountMasked(partnerId: string) {
  const snap = await firestore.collection("partnerBankAccounts").doc(partnerId).get();
  if (!snap.exists) return { isRegistered: false, pending: null };
  const d = snap.data() as PartnerBankAccountDoc;

  const pending = d.pending
    ? {
        bankName: d.pending.bankName,
        maskedAccount: d.pending.maskedAccount,
        last4: d.pending.last4,
        requestedAt: d.pending.requestedAt,
      }
    : null;

  const base: any = {
    isRegistered: Boolean(d.cipherText && d.bankName),
    bankName: d.bankName,
    maskedAccount: d.maskedAccount,
    last4: d.last4,
  };
  if (pending) base.pending = pending;
  return base;
}

export async function revealPartnerBankAccount(
  partnerId: string,
  actor: { id: string; name: string; role: string; email?: string | null }
): Promise<{ bankName: SupportedBank; accountNumber: string; last4: string }> {
  const snap = await firestore.collection("partnerBankAccounts").doc(partnerId).get();
  if (!snap.exists) throw new Error("등록된 정산 계좌가 없습니다.");
  const d = snap.data() as PartnerBankAccountDoc;
  if (!d.cipherText || !d.iv || !d.authTag || !d.bankName) {
    throw new Error("등록된 정산 계좌가 없습니다.");
  }
  const accountNumber = decryptSensitiveData({
    cipherText: d.cipherText,
    iv: d.iv,
    authTag: d.authTag,
  });

  await createAuditLog({
    action: "partner.reveal_bank_account",
    actorId: actor.id,
    actorEmail: actor.email ?? null,
    entityType: "partner",
    entityId: partnerId,
    afterJson: { bankName: d.bankName, last4: d.last4, revealedAt: new Date() },
  });

  return { bankName: d.bankName, accountNumber, last4: d.last4 ?? "" };
}

export async function getPartnerBankAccountAdminView(partnerId: string) {
  const snap = await firestore.collection("partnerBankAccounts").doc(partnerId).get();
  if (!snap.exists) return { isRegistered: false };
  const d = snap.data() as PartnerBankAccountDoc;

  const pending = d.pending
    ? {
        requestId: d.pending.requestId,
        bankName: d.pending.bankName,
        maskedAccount: d.pending.maskedAccount,
        last4: d.pending.last4,
        requestedAt: d.pending.requestedAt,
      }
    : null;

  const base: any = {
    isRegistered: Boolean(d.cipherText && d.bankName),
    bankName: d.bankName,
    last4: d.last4,
    maskedAccount: d.maskedAccount,
    accountHolderMasked: d.accountHolder ? maskName(d.accountHolder) : undefined,
  };
  if (d.approvedAt !== undefined && d.approvedAt !== null) {
    base.approvedAt = d.approvedAt;
  }
  if (pending) {
    base.pending = pending;
  }
  return base;
}

export async function getDecryptedBankAccountForExport(
  partnerId: string
): Promise<{ bankName: string; accountNumber: string; accountHolder?: string } | null> {
  try {
    const snap = await firestore.collection("partnerBankAccounts").doc(partnerId).get();
    if (!snap.exists) return null;
    const d = snap.data() as PartnerBankAccountDoc;
    if (!d.cipherText || !d.iv || !d.authTag || !d.bankName) return null;
    const accountNumber = decryptSensitiveData({
      cipherText: d.cipherText,
      iv: d.iv,
      authTag: d.authTag,
    });
    return { bankName: d.bankName, accountNumber, accountHolder: d.accountHolder || "" };
  } catch {
    return null;
  }
}

export async function readBankAccountForSettlement(
  partnerId: string
): Promise<{ state: "none" } | { state: "error" } | { state: "ok"; bankName: string; accountNumber: string; accountHolder?: string }> {
  try {
    const snap = await firestore.collection("partnerBankAccounts").doc(partnerId).get();
    if (!snap.exists) return { state: "none" };
    const d = snap.data() as PartnerBankAccountDoc;
    if (!d.cipherText || !d.iv || !d.authTag || !d.bankName) {
      captureServerError(new Error("Partner bank account missing required cipher fields"), { stage: "readBankAccountForSettlement.missingFields", partnerId });
      return { state: "error" };
    }
    const accountNumber = decryptSensitiveData({
      cipherText: d.cipherText,
      iv: d.iv,
      authTag: d.authTag,
    });
    return { state: "ok", bankName: d.bankName, accountNumber, accountHolder: d.accountHolder || "" };
  } catch (err) {
    captureServerError(err, { stage: "readBankAccountForSettlement.decrypt", partnerId });
    return { state: "error" };
  }
}

export async function getDecryptedBankAccountsForExport(
  ids: string[]
): Promise<Map<string, { bankName: string; accountNumber: string; accountHolder: string }>> {
  const result = new Map<string, { bankName: string; accountNumber: string; accountHolder: string }>();
  if (!ids || ids.length === 0) return result;

  const chunkSize = 10;
  for (let i = 0; i < ids.length; i += chunkSize) {
    const chunk = ids.slice(i, i + chunkSize);
    const chunkResults = await Promise.all(
      chunk.map(async (id) => ({ id, item: await getDecryptedBankAccountForExport(id) }))
    );
    for (const { id, item } of chunkResults) {
      if (item) {
        result.set(id, { bankName: item.bankName, accountNumber: item.accountNumber, accountHolder: item.accountHolder || "" });
      }
    }
  }
  return result;
}
