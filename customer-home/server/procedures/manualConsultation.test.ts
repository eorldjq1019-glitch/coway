import { describe, it, expect, vi, beforeEach } from "vitest";
import { computePhoneHash, decryptLeadField } from "../db/leadCrypto.js";

const mockSet = vi.fn();
const mockAddActivity = vi.fn();
const mockCreateAuditLog = vi.fn();

vi.mock("../_core/firestore.js", () => ({
  firestore: {},
}));

vi.mock("../db/collections.js", () => ({
  consultationDoc: vi.fn(() => ({
    set: mockSet,
  })),
  activitiesOf: vi.fn(() => ({
    add: mockAddActivity,
  })),
}));

vi.mock("../db.js", () => ({
  createAuditLog: (...args: any[]) => mockCreateAuditLog(...args),
  validateReferralCode: vi.fn().mockResolvedValue({ valid: true }),
}));

import { router } from "../_core/trpc.js";
import { createManualConsultation } from "./manualConsultation.js";

const testRouter = router({ createManualConsultation });

describe("manualConsultation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("encrypts name, customerName, phone, computes phoneHash, and masks audit log", async () => {
    const ctx = {
      user: {
        openId: "agent-1",
        name: "김상담",
        email: "agent1@coway.test",
        role: "agent",
        branchId: "branch-gangnam",
      },
      req: { ip: "127.0.0.1" },
    } as any;

    const caller = testRouter.createCaller(ctx);

    const res = await caller.createManualConsultation({
      name: "홍길동",
      phone: "010-1234-5678",
      inboundChannel: "phone_inbound",
      initialNote: "수기 접수 테스트",
    });

    expect(res.success).toBe(true);
    expect(res.id).toMatch(/^manual-/);

    expect(mockSet).toHaveBeenCalledTimes(1);
    const savedData = mockSet.mock.calls[0][0];

    // Firestore data must be encrypted with "enc:v1:"
    expect(savedData.name.startsWith("enc:v1:")).toBe(true);
    expect(savedData.customerName.startsWith("enc:v1:")).toBe(true);
    expect(savedData.phone.startsWith("enc:v1:")).toBe(true);

    // Decryption must yield original plaintext
    expect(decryptLeadField(savedData.name)).toBe("홍길동");
    expect(decryptLeadField(savedData.customerName)).toBe("홍길동");
    expect(decryptLeadField(savedData.phone)).toBe("010-1234-5678");

    // phoneHash must be HMAC keyed hash
    expect(savedData.phoneHash).toBe(computePhoneHash("01012345678"));

    // Audit log must NOT contain plaintext phone or unmasked name
    expect(mockCreateAuditLog).toHaveBeenCalledTimes(1);
    const auditCall = mockCreateAuditLog.mock.calls[0][0];
    expect(auditCall.afterJson.name).toBe("홍**");
    expect(auditCall.afterJson.phone).toBe("010-****-5678");
    expect(auditCall.afterJson.phone).not.toBe("010-1234-5678");
  });
});
