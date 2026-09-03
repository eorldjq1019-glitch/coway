import { describe, expect, it, vi, beforeEach } from "vitest";
import {
  encryptSensitiveData,
  decryptSensitiveData,
  isSensitiveEnvelopeEnabled,
  validateSensitiveFieldType,
} from "./_core/sensitiveEnvelope.js";
import {
  storeSensitiveEnvelope,
  revealSensitiveEnvelope,
  deleteSensitiveEnvelope,
} from "./db/sensitiveEnvelopes.js";
import { firestore } from "./_core/firestore.js";

describe("M26: 민감정보 봉투(AES-256-GCM) 암호화 & 라이프사이클 테스트", () => {
  const TEST_KEY = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("1. 키 없으면 비활성: SENSITIVE_ENVELOPE_KEY가 없으면 기능 비활성", () => {
    expect(isSensitiveEnvelopeEnabled("")).toBe(false);
    expect(isSensitiveEnvelopeEnabled(TEST_KEY)).toBe(true);
  });

  it("2. 암복호화 왕복: 계좌번호 암호화 후 복호화 시 정확히 원문 복원 및 last4 산출", () => {
    const rawAccount = "123-456-78901234";
    const enc = encryptSensitiveData(rawAccount, TEST_KEY);

    expect(enc.last4).toBe("1234");
    expect(enc.cipherText).not.toBe(rawAccount);

    const decrypted = decryptSensitiveData(enc, TEST_KEY);
    expect(decrypted).toBe(rawAccount);
  });

  it("3. 카드 타입 거부: 카드정보 보관 규제에 따라 카드 타입은 sensitive 등록 차단", () => {
    expect(() => validateSensitiveFieldType("sensitive", "신용카드 번호")).toThrow(
      "카드정보 보관 규제"
    );
    expect(() => validateSensitiveFieldType("sensitive", "bankAccount")).not.toThrow();
  });

  it("4. 열람 및 감사로그: revealSensitiveEnvelope 호출 시 복호화 및 auditLogs 기록", async () => {
    const enc = encryptSensitiveData("3333-01-998877", TEST_KEY);
    const mockDoc = {
      exists: true,
      data: () => ({
        cipherText: enc.cipherText,
        iv: enc.iv,
        authTag: enc.authTag,
        last4: enc.last4,
      }),
    };

    const mockAuditAdd = vi.fn().mockResolvedValue({ id: "audit-1" });
    const spyCol = vi.spyOn(firestore, "collection").mockReturnValue({
      doc: () => ({
        get: async () => mockDoc,
      }),
      add: mockAuditAdd,
    } as any);

    process.env.SENSITIVE_ENVELOPE_KEY = TEST_KEY;
    const res = await revealSensitiveEnvelope("lead-1", {
      id: "agent-1",
      role: "manager",
      name: "김팀장",
    });

    expect(res.plainText).toBe("3333-01-998877");
    expect(res.last4).toBe("8877");
    expect(mockAuditAdd).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "sensitive_envelope_reveal",
        actorId: "agent-1",
        targetId: "lead-1",
      })
    );

    spyCol.mockRestore();
  });

  it("5. 접수 완료 시 삭제: deleteSensitiveEnvelope 호출 시 삭제 및 감사로그", async () => {
    const mockDelete = vi.fn().mockResolvedValue(undefined);
    const mockAuditAdd = vi.fn().mockResolvedValue({ id: "audit-2" });
    const spyCol = vi.spyOn(firestore, "collection").mockReturnValue({
      doc: () => ({
        get: async () => ({ exists: true }),
        delete: mockDelete,
      }),
      add: mockAuditAdd,
    } as any);

    const deleted = await deleteSensitiveEnvelope("lead-1", "hq_submitted");
    expect(deleted).toBe(true);
    expect(mockDelete).toHaveBeenCalled();
    expect(mockAuditAdd).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "sensitive_envelope_delete",
        targetId: "lead-1",
      })
    );

    spyCol.mockRestore();
  });
});
