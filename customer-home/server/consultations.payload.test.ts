import { describe, expect, it, vi, beforeEach } from "vitest";

const mockTxCreate = vi.fn();
const mockTxGet = vi.fn();
const mockTxSet = vi.fn();
const mockTxUpdate = vi.fn();

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: (colName: string) => ({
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
import { decryptLeadField } from "./db/leadCrypto.js";

function findUndefinedPaths(obj: any, prefix = ""): string[] {
  const undefs: string[] = [];
  if (!obj || typeof obj !== "object") return undefs;
  for (const [key, val] of Object.entries(obj)) {
    const p = prefix ? `${prefix}.${key}` : key;
    if (val === undefined) undefs.push(p);
    else if (val && typeof val === "object" && !(val instanceof Date)) {
      undefs.push(...findUndefinedPaths(val, p));
    }
  }
  return undefs;
}

describe("COWAY-FIX-A2-5: consultations.payload.test.ts", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockTxGet.mockResolvedValue({ exists: false, empty: true, docs: [], data: () => ({}) });
  });

  it("변형 1: 견적 없음 — undefined 0건 + 동의 필드 3개·completionToken 존재 단언", async () => {
    await createConsultationAtomic({
      idempotencyKey: "11111111-1111-4111-8111-111111111111",
      name: "홍길동",
      phone: "010-1234-5678",
      consent: true,
      marketingConsent: false,
      nightConsent: false,
    });

    expect(mockTxCreate).toHaveBeenCalledTimes(2);
    const consultPayload = mockTxCreate.mock.calls[1][1];

    const undefinedPaths = findUndefinedPaths(consultPayload);
    expect(undefinedPaths).toEqual([]);
    expect("quoteSnapshot" in consultPayload).toBe(false);
    expect("specialCode" in consultPayload).toBe(false);

    expect(consultPayload.consentAt).toBeDefined();
    expect(consultPayload.consentAgreedAt).toBeDefined();
    expect(consultPayload.marketingConsentAt).toBeNull();
    expect(consultPayload.nightConsentAt).toBeNull();
    expect(typeof consultPayload.completionToken).toBe("string");
    expect(consultPayload.completionToken.length).toBeGreaterThan(0);
    expect(consultPayload.leadStage).toBe("new");
  });

  it("변형 2: specialCode 없음/만료(미설정) — specialCode 키 미생성 및 undefined 0건", async () => {
    await createConsultationAtomic({
      idempotencyKey: "22222222-2222-4222-8222-222222222222",
      name: "이순신",
      phone: "010-2345-6789",
      consent: true,
      quoteSnapshot: { monthlyFee: 30000, channel: "general" },
    });

    const consultPayload = mockTxCreate.mock.calls[1][1];
    const undefinedPaths = findUndefinedPaths(consultPayload);
    expect(undefinedPaths).toEqual([]);
    expect("specialCode" in consultPayload).toBe(false);
    expect(consultPayload.quoteSnapshot).toBeDefined();
    expect(consultPayload.leadStage).toBe("new");
  });

  it("변형 3: +821012345678 전화 — phoneHash 생성 및 undefined 0건", async () => {
    await createConsultationAtomic({
      idempotencyKey: "33333333-3333-4333-8333-333333333333",
      name: "강감찬",
      phone: "+821012345678",
      consent: true,
      email: "TEST@EXAMPLE.COM ",
    });

    const consultPayload = mockTxCreate.mock.calls[1][1];
    const undefinedPaths = findUndefinedPaths(consultPayload);
    expect(undefinedPaths).toEqual([]);
    expect(typeof consultPayload.phoneHash).toBe("string");
    expect(consultPayload.phoneHash).toHaveLength(64);
    expect(consultPayload.email).toMatch(/^enc:v1:/);
    expect(decryptLeadField(consultPayload.email)).toBe("test@example.com");
  });

  it("변형 4: 마케팅 동의 true / 야간 false — marketingConsentAt 존재, nightConsentAt null", async () => {
    await createConsultationAtomic({
      idempotencyKey: "44444444-4444-4444-8444-444444444444",
      name: "을지문덕",
      phone: "010-9999-8888",
      consent: true,
      marketingConsent: true,
      nightConsent: false,
    });

    const consultPayload = mockTxCreate.mock.calls[1][1];
    const undefinedPaths = findUndefinedPaths(consultPayload);
    expect(undefinedPaths).toEqual([]);
    expect(consultPayload.consentAt).toBeDefined();
    expect(consultPayload.marketingConsentAt).not.toBeNull();
    expect(consultPayload.marketingConsentAt).toBeDefined();
    expect(consultPayload.nightConsentAt).toBeNull();
    expect(consultPayload.completionToken).toBeDefined();
  });

  it("변형 5: 배열 내 undefined — planJson.items 및 quoteSnapshot.items 내 undefined 0건", async () => {
    await createConsultationAtomic({
      idempotencyKey: "55555555-5555-4555-8555-555555555555",
      name: "안중근",
      phone: "010-5555-5555",
      consent: true,
      planJson: {
        items: [{ productId: "p1", variantId: undefined }],
        productIds: ["p1"],
        monthlyTotal: 30000,
      },
      quoteSnapshot: {
        items: [{ fee: undefined }],
      },
    });

    const consultPayload = mockTxCreate.mock.calls[1][1];
    const undefinedPaths = findUndefinedPaths(consultPayload);
    expect(undefinedPaths).toEqual([]);
  });
});
