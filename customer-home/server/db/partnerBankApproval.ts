import { firestore } from "../_core/firestore.js";
import { type PartnerBankAccountDoc } from "./partnerBankAccounts.js";

export interface BankApprovalActor {
  id: string;
  name: string;
  role: string;
  email?: string | null;
}

export async function approvePendingBankAccount(
  partnerId: string,
  expectedRequestId: string,
  actor: BankApprovalActor
): Promise<{ success: boolean }> {
  return firestore.runTransaction(async (tx) => {
    const docRef = firestore.collection("partnerBankAccounts").doc(partnerId);
    const snap = await tx.get(docRef);
    if (!snap.exists) {
      throw new Error("PRECONDITION_FAILED: 계좌 문서가 존재하지 않습니다.");
    }
    const data = snap.data() as PartnerBankAccountDoc;
    if (!data.pending) {
      throw new Error("PRECONDITION_FAILED: 승인 대기 중인 계좌 요청이 없습니다.");
    }
    if (data.pending.requestId !== expectedRequestId) {
      throw new Error("CONFLICT: 계좌 변경 요청 번호가 일치하지 않습니다.");
    }

    const pending = data.pending;
    const nowIso = new Date().toISOString();

    tx.set(
      docRef,
      {
        partnerId,
        bankName: pending.bankName,
        accountHolder: pending.accountHolder ?? null,
        cipherText: pending.cipherText,
        iv: pending.iv,
        authTag: pending.authTag,
        last4: pending.last4,
        maskedAccount: pending.maskedAccount,
        approvedAt: nowIso,
        approvedBy: actor.id,
        pending: null,
      },
      { merge: true }
    );

    const auditRef = firestore.collection("auditLogs").doc();
    tx.set(auditRef, {
      action: "partner.bank_account_approved",
      actorId: actor.id,
      actorEmail: actor.email ?? null,
      entityType: "partner",
      entityId: partnerId,
      beforeJson: {
        bankName: data.bankName ?? null,
        last4: data.last4 ?? null,
        maskedAccount: data.maskedAccount ?? null,
      },
      afterJson: {
        bankName: pending.bankName,
        last4: pending.last4,
        maskedAccount: pending.maskedAccount,
        requestId: pending.requestId,
        approvedAt: nowIso,
      },
      createdAt: new Date(),
    });

    return { success: true };
  });
}

export async function rejectPendingBankAccount(
  partnerId: string,
  expectedRequestId: string,
  actor: BankApprovalActor
): Promise<{ success: boolean }> {
  return firestore.runTransaction(async (tx) => {
    const docRef = firestore.collection("partnerBankAccounts").doc(partnerId);
    const snap = await tx.get(docRef);
    if (!snap.exists) {
      throw new Error("PRECONDITION_FAILED: 계좌 문서가 존재하지 않습니다.");
    }
    const data = snap.data() as PartnerBankAccountDoc;
    if (!data.pending) {
      throw new Error("PRECONDITION_FAILED: 반려 대기 중인 계좌 요청이 없습니다.");
    }
    if (data.pending.requestId !== expectedRequestId) {
      throw new Error("CONFLICT: 계좌 변경 요청 번호가 일치하지 않습니다.");
    }

    const pending = data.pending;
    const nowIso = new Date().toISOString();

    tx.set(
      docRef,
      {
        pending: null,
        lastRejectedAt: nowIso,
      },
      { merge: true }
    );

    const auditRef = firestore.collection("auditLogs").doc();
    tx.set(auditRef, {
      action: "partner.bank_account_rejected",
      actorId: actor.id,
      actorEmail: actor.email ?? null,
      entityType: "partner",
      entityId: partnerId,
      beforeJson: {
        bankName: pending.bankName,
        last4: pending.last4,
        maskedAccount: pending.maskedAccount,
        requestId: pending.requestId,
      },
      afterJson: {
        rejectedAt: nowIso,
        lastRejectedRequestId: pending.requestId,
      },
      createdAt: new Date(),
    });

    return { success: true };
  });
}

export async function confirmLegacyBankAccount(
  partnerId: string,
  actor: BankApprovalActor
): Promise<{ success: boolean }> {
  return firestore.runTransaction(async (tx) => {
    const docRef = firestore.collection("partnerBankAccounts").doc(partnerId);
    const snap = await tx.get(docRef);
    if (!snap.exists) {
      throw new Error("PRECONDITION_FAILED: 계좌 문서가 존재하지 않습니다.");
    }
    const data = snap.data() as PartnerBankAccountDoc;

    if (!data.cipherText || data.pending || data.approvedAt) {
      throw new Error(
        "PRECONDITION_FAILED: 이전 계좌 확인 조건(최상위 cipherText 있음 && pending 없음 && approvedAt 없음)을 만족하지 않습니다."
      );
    }

    const nowIso = new Date().toISOString();

    tx.set(
      docRef,
      {
        approvedAt: nowIso,
        approvedBy: actor.id,
      },
      { merge: true }
    );

    const auditRef = firestore.collection("auditLogs").doc();
    tx.set(auditRef, {
      action: "partner.bank_account_legacy_confirmed",
      actorId: actor.id,
      actorEmail: actor.email ?? null,
      entityType: "partner",
      entityId: partnerId,
      beforeJson: {
        bankName: data.bankName ?? null,
        last4: data.last4 ?? null,
        approvedAt: null,
      },
      afterJson: {
        approvedAt: nowIso,
        approvedBy: actor.id,
      },
      createdAt: new Date(),
    });

    return { success: true };
  });
}
