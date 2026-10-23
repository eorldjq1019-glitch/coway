import { describe, expect, it, vi, beforeEach } from "vitest";

const docStore = new Map<string, any>();
const auditStore: any[] = [];

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: (colName: string) => {
      if (colName === "partnerBankAccounts") {
        return {
          doc: (id: string) => ({
            set: async (data: any) => { docStore.set(id, data); },
            get: async () => ({
              exists: docStore.has(id),
              data: () => docStore.get(id),
            }),
          }),
        };
      }
      if (colName === "auditLogs") {
        return {
          add: async (data: any) => {
            auditStore.push(data);
            return { id: `audit-${auditStore.length}` };
          },
        };
      }
      return {} as any;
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

    const masked = await getPartnerBankAccountMasked("partner-001");
    expect(masked.isRegistered).toBe(true);
    expect(masked.bankName).toBe("국민은행");
    expect(masked.maskedAccount).toBe("***-1234");
    expect(masked.last4).toBe("1234");

    const rawDoc = docStore.get("partner-001");
    expect(rawDoc.cipherText).toBeDefined();
    expect(rawDoc.cipherText).not.toContain("12345678901234");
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

    const revealed = await revealPartnerBankAccount("partner-002", {
      id: "mgr-01",
      name: "이지점장",
      role: "manager",
      email: "mgr@coway.test",
    });

    expect(revealed.bankName).toBe("카카오뱅크");
    expect(revealed.accountNumber).toBe("3333-01-2345678");
    expect(revealed.last4).toBe("5678");

    expect(auditStore).toHaveLength(1);
    const log = auditStore[0];
    expect(log.action).toBe("partner.reveal_bank_account");
    expect(log.actorId).toBe("mgr-01");
    expect(log.entityId).toBe("partner-002");
  });

  it("엑셀 정산용 복호화 헬퍼 (getDecryptedBankAccountForExport)", async () => {
    await savePartnerBankAccount("partner-003", "하나은행", "987654321098", "강감찬");

    const exportData = await getDecryptedBankAccountForExport("partner-003");
    expect(exportData).not.toBeNull();
    expect(exportData?.bankName).toBe("하나은행");
    expect(exportData?.accountNumber).toBe("987654321098");
    expect(exportData?.accountHolder).toBe("강감찬");

    const adminView = await getPartnerBankAccountAdminView("partner-003");
    expect(adminView).toEqual({
      isRegistered: true,
      bankName: "하나은행",
      last4: "1098",
      maskedAccount: "***-1098",
      accountHolderMasked: "강*찬",
    });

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
