import { describe, expect, it, vi, beforeEach } from "vitest";
import { encryptLeadField, decryptLeadField, decryptLeadContact } from "./db/leadCrypto.js";
import { maskEmail } from "../shared/pii.js";
import { buildConsultationSyncPayload } from "../shared/syncPayload.js";

const mockTxCreate = vi.fn();
const mockTxGet = vi.fn();
const mockTxSet = vi.fn();
const mockTxUpdate = vi.fn();

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: (colName: string) => ({
      _colName: colName,
      doc: (id: string) => ({
        _isDoc: true,
        _colName: colName,
        id,
      }),
      where: vi.fn().mockReturnThis(),
      orderBy: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      get: vi.fn().mockResolvedValue({ docs: [], empty: true }),
    }),
    runTransaction: vi.fn(async (fn: any) => {
      const tx = {
        get: mockTxGet,
        set: mockTxSet,
        create: mockTxCreate,
        update: mockTxUpdate,
      };
      return await fn(tx);
    }),
  },
}));

import { createConsultationAtomic } from "./db/autoAssign.js";

describe("PH18a: 상담 리드 이메일 암호화 (leadEmail.enc.test.ts)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockTxGet.mockResolvedValue({ exists: false, empty: true, docs: [], data: () => ({}) });
  });

  it("① encryptLeadField가 enc:v1: 로 시작하고 decryptLeadField로 되돌려진다", () => {
    const plain = "a@b.com";
    const enc = encryptLeadField(plain);
    expect(enc.startsWith("enc:v1:")).toBe(true);
    const dec = decryptLeadField(enc);
    expect(dec).toBe(plain);
  });

  it("② decryptLeadContact가 이메일을 올바르게 처리한다 (복호화 / 키 없음 / 평문 보존)", () => {
    const encName = encryptLeadField("홍길동");
    const encPhone = encryptLeadField("010-1234-5678");
    const encEmail = encryptLeadField("test@coway.com");

    const leadWithEnc = decryptLeadContact({
      name: encName,
      phone: encPhone,
      email: encEmail,
    });
    expect(leadWithEnc.name).toBe("홍길동");
    expect(leadWithEnc.phone).toBe("010-1234-5678");
    expect(leadWithEnc.email).toBe("test@coway.com");

    const leadNoEmail = decryptLeadContact({
      name: encName,
      phone: encPhone,
    });
    expect("email" in leadNoEmail).toBe(false);

    const leadPlainEmail = decryptLeadContact({
      name: encName,
      phone: encPhone,
      email: "plain@coway.com",
    });
    expect(leadPlainEmail.email).toBe("plain@coway.com");
  });

  it("③ maskEmail(decryptLeadField(암호문))이 마스킹을 정상 생성한다", () => {
    const plain = "user@example.com";
    const enc = encryptLeadField(plain);
    const decrypted = decryptLeadField(enc);
    const masked = maskEmail(decrypted);

    expect(masked).toBe(maskEmail(plain));
    expect(masked).toBe("us**@example.com");
  });

  it("④ buildConsultationSyncPayload 이메일 미러 제어 (암호문: null, 평문: 마스킹, 없음: null)", () => {
    const encEmail = encryptLeadField("secret@example.com");

    const resEnc = buildConsultationSyncPayload("sync-1", {
      name: "홍길동",
      phone: "010-1234-5678",
      email: encEmail,
    });
    expect(resEnc.ok).toBe(true);
    if (resEnc.ok) {
      expect(resEnc.payload.email).toBeNull();
    }

    const resPlain = buildConsultationSyncPayload("sync-2", {
      name: "홍길동",
      phone: "010-1234-5678",
      email: "plain@example.com",
    });
    expect(resPlain.ok).toBe(true);
    if (resPlain.ok) {
      expect(resPlain.payload.email).toBe("pl***@example.com");
    }

    const resNone = buildConsultationSyncPayload("sync-3", {
      name: "홍길동",
      phone: "010-1234-5678",
    });
    expect(resNone.ok).toBe(true);
    if (resNone.ok) {
      expect(resNone.payload.email).toBeNull();
    }
  });

  it("⑤ 저장 연결 확인: createConsultationAtomic 접수 시 Firestore 페이로드의 email이 enc:v1:로 암호화된다", async () => {
    await createConsultationAtomic({
      idempotencyKey: "12345678-1234-4234-8234-1234567890ab",
      name: "신청자",
      phone: "010-5678-1234",
      email: "APPLY@TEST.COM ",
      consent: true,
    });

    expect(mockTxCreate).toHaveBeenCalledTimes(2);
    const consultPayload = mockTxCreate.mock.calls[1]?.[1];
    expect(consultPayload).toBeDefined();
    if (consultPayload) {
      expect(typeof consultPayload.email).toBe("string");
      expect(consultPayload.email.startsWith("enc:v1:")).toBe(true);
      expect(decryptLeadField(consultPayload.email)).toBe("apply@test.com");
    }
  });
});
