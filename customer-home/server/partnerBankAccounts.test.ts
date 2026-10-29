import { describe, expect, it, vi, beforeEach } from "vitest";

const docStore = new Map<string, any>();
const auditStore: any[] = [];

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: (colName: string) => {
      if (colName === "partnerBankAccounts") {
        return {
          doc: (id: string) => ({
            id,
            set: async (data: any, opts?: any) => {
              if (opts?.merge) {
                const prev = docStore.get(id) || {};
                docStore.set(id, { ...prev, ...data });
              } else {
                docStore.set(id, data);
              }
            },
            get: async () => ({
              exists: docStore.has(id),
              id,
              data: () => docStore.get(id),
            }),
          }),
        };
      }
      if (colName === "auditLogs") {
        return {
          doc: (id?: string) => ({
            id: id || `audit-${Math.random().toString(36).slice(2)}`,
            _col: "auditLogs",
          }),
          add: async (data: any) => {
            auditStore.push(data);
            return { id: `audit-${auditStore.length}` };
          },
        };
      }
      return {} as any;
    },
    runTransaction: async (updateFunction: (tx: any) => Promise<any>) => {
      const tx = {
        get: async (ref: any) => ({
          exists: docStore.has(ref.id),
          id: ref.id,
          data: () => docStore.get(ref.id),
        }),
        set: (ref: any, val: any, opts?: any) => {
          if (ref._col === "auditLogs") {
            auditStore.push({ id: ref.id, ...val });
            return;
          }
          if (opts?.merge) {
            const prev = docStore.get(ref.id) || {};
            docStore.set(ref.id, { ...prev, ...val });
          } else {
            docStore.set(ref.id, val);
          }
        },
      };
      return updateFunction(tx);
    },
  },
}));

import {
  savePartnerBankAccount,
  getPartnerBankAccountMasked,
  getPartnerBankAccountAdminView,
  revealPartnerBankAccount,
  getDecryptedBankAccountForExport,
  getDecryptedBankAccountsForExport,
} from "./db/partnerBankAccounts.js";
import { approvePendingBankAccount } from "./db/partnerBankApproval.js";

describe("partnerBankAccounts 암복호화 왕복 및 PII 보안 검증", () => {
  beforeEach(() => {
    docStore.clear();
    auditStore.length = 0;
  });

  it("계좌번호 암호화 저장 및 마스킹 조회 (AES-256-GCM)", async () => {
    const res = await savePartnerBankAccount("partner-001", "국민은행", "12345678901234", "홍길동");
    expect(res.success).toBe(true);
    expect(res.bankName).toBe("국민은행");
    expect(res.maskedAccount).toBe("***-1234");
    expect(res.pending).toBe(true);

    // 저장 직후: pending 에 새 계좌, 최상위는 미등록
    const maskedBefore = await getPartnerBankAccountMasked("partner-001");
    expect(maskedBefore.isRegistered).toBe(false);
    expect(maskedBefore.pending?.bankName).toBe("국민은행");
    expect(maskedBefore.pending?.maskedAccount).toBe("***-1234");
    expect(maskedBefore.pending?.last4).toBe("1234");

    const rawDoc = docStore.get("partner-001");
    expect(rawDoc.pending.cipherText).toBeDefined();
    expect(rawDoc.pending.cipherText).not.toContain("12345678901234");

    // 대표 승인 후: active 등록 완료
    await approvePendingBankAccount("partner-001", rawDoc.pending.requestId, {
      id: "pres",
      name: "대표",
      role: "president",
    });

    const maskedAfter = await getPartnerBankAccountMasked("partner-001");
    expect(maskedAfter.isRegistered).toBe(true);
    expect(maskedAfter.bankName).toBe("국민은행");
    expect(maskedAfter.maskedAccount).toBe("***-1234");
    expect(maskedAfter.last4).toBe("1234");
  });

  it("유효하지 않은 계좌번호 길이는 거부된다 (8~20자리 숫자)", async () => {
    await expect(
      savePartnerBankAccount("partner-001", "신한은행", "12345")
    ).rejects.toThrow("계좌번호는 8~20자리 숫자여야 합니다.");

    await expect(
      savePartnerBankAccount("partner-001", "신한은행", "1234567890123456789012345")
    ).rejects.toThrow("계좌번호는 8~20자리 숫자여야 합니다.");
  });

  it("복호화 왕복(Roundtrip) 및 WORM 감사로그 생성", async () => {
    await savePartnerBankAccount("partner-002", "카카오뱅크", "3333-01-2345678", "이순신");
    const rawDoc = docStore.get("partner-002");
    await approvePendingBankAccount("partner-002", rawDoc.pending.requestId, {
      id: "pres",
      name: "대표",
      role: "president",
    });

    const revealed = await revealPartnerBankAccount("partner-002", {
      id: "mgr-01",
      name: "이지점장",
      role: "manager",
      email: "mgr@coway.test",
    });

    expect(revealed.bankName).toBe("카카오뱅크");
    expect(revealed.accountNumber).toBe("3333-01-2345678");
    expect(revealed.last4).toBe("5678");

    const revealLog = auditStore.find((l) => l.action === "partner.reveal_bank_account");
    expect(revealLog).toBeDefined();
    expect(revealLog.action).toBe("partner.reveal_bank_account");
    expect(revealLog.actorId).toBe("mgr-01");
    expect(revealLog.entityId).toBe("partner-002");
  });

  it("엑셀 정산용 복호화 헬퍼 (getDecryptedBankAccountForExport)", async () => {
    await savePartnerBankAccount("partner-003", "하나은행", "987654321098", "강감찬");

    // 저장 직후에는 pending 상태이므로 export 는 null, adminView 는 isRegistered: false
    const exportBefore = await getDecryptedBankAccountForExport("partner-003");
    expect(exportBefore).toBeNull();

    const rawDoc = docStore.get("partner-003");
    await approvePendingBankAccount("partner-003", rawDoc.pending.requestId, {
      id: "pres",
      name: "대표",
      role: "president",
    });

    const exportData = await getDecryptedBankAccountForExport("partner-003");
    expect(exportData).not.toBeNull();
    expect(exportData?.bankName).toBe("하나은행");
    expect(exportData?.accountNumber).toBe("987654321098");
    expect(exportData?.accountHolder).toBe("강감찬");

    const adminView = await getPartnerBankAccountAdminView("partner-003");
    expect(adminView.isRegistered).toBe(true);
    expect(adminView.bankName).toBe("하나은행");
    expect(adminView.last4).toBe("1098");
    expect(adminView.maskedAccount).toBe("***-1098");
    expect(adminView.accountHolderMasked).toBe("강*찬");

    const batchRes = await getDecryptedBankAccountsForExport(["partner-003", "non-existent"]);
    expect(batchRes.size).toBe(1);
    expect(batchRes.get("partner-003")).toEqual({
      bankName: "하나은행",
      accountNumber: "987654321098",
      accountHolder: "강감찬",
    });

    const nonExistent = await getDecryptedBankAccountForExport("non-existent");
    expect(nonExistent).toBeNull();
  });
});
