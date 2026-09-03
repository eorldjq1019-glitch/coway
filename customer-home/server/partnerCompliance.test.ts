import { describe, it, expect, vi } from "vitest";
import {
  hashIp,
  checkReferralAbuse,
  recordPrivacyConsent,
} from "./db/partnerCompliance.js";
import { CONSULTATIONS } from "./db/collections.js";

// Mock firestore for compliance tests
const mockStore: Record<string, any[]> = {
  [CONSULTATIONS]: [],
  compliance_flags: [],
  privacy_consents: [],
  auditLogs: [],
};

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn((name: string) => ({
      where: vi.fn().mockReturnThis(),
      get: vi.fn().mockImplementation(async () => {
        const items = mockStore[name] || [];
        return {
          size: items.length,
          docs: items.map((item, idx) => ({ id: `doc-${idx}`, data: () => item })),
        };
      }),
      add: vi.fn().mockImplementation(async (data: any) => {
        if (!mockStore[name]) mockStore[name] = [];
        mockStore[name].push(data);
        return { id: `id-${mockStore[name].length}` };
      }),
    })),
  },
}));

describe("M14: Partner Compliance & Abuse Detection Tests", () => {
  it("1. IP 해싱 무결성 및 고유성 검증", () => {
    const hash1 = hashIp("192.168.1.100");
    const hash2 = hashIp("192.168.1.100");
    const hash3 = hashIp("10.0.0.1");

    expect(hash1).toBe(hash2);
    expect(hash1).not.toBe(hash3);
    expect(hash1.length).toBe(16);
  });

  it("2. 개인정보 처리 서약 동의 버전 기록 검증", async () => {
    const consentId = await recordPrivacyConsent({
      userId: "partner-001",
      version: "v2026.08",
      ip: "127.0.0.1",
      userAgent: "Mozilla/5.0",
    });

    expect(consentId).toBeDefined();
    expect(mockStore.privacy_consents.length).toBeGreaterThan(0);
    const lastRecord = mockStore.privacy_consents[mockStore.privacy_consents.length - 1];
    expect(lastRecord.version).toBe("v2026.08");
  });

  it("3. 추천인 코드 남용 감지 (임계값 5회 미만 정상)", async () => {
    mockStore[CONSULTATIONS] = [{ referralCode: "CW_TEST", ipHash: hashIp("1.2.3.4") }];

    const result = await checkReferralAbuse({
      code: "CW_TEST",
      ip: "1.2.3.4",
      threshold: 5,
    });

    expect(result.isAbuse).toBe(false);
    expect(result.count).toBe(1);
  });

  it("4. 추천인 코드 남용 감지 (임계값 5회 이상 플래그 및 보류 부여)", async () => {
    mockStore[CONSULTATIONS] = Array.from({ length: 6 }, () => ({
      referralCode: "CW_ABUSE_CODE",
      ipHash: hashIp("1.2.3.4"),
    }));

    const result = await checkReferralAbuse({
      code: "CW_ABUSE_CODE",
      ip: "1.2.3.4",
      threshold: 5,
    });

    expect(result.isAbuse).toBe(true);
    expect(result.count).toBe(6);
    expect(result.flagId).toBeDefined();
    expect(mockStore.compliance_flags.length).toBeGreaterThan(0);
  });
});
