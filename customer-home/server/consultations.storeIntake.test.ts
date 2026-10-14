import { describe, expect, it, vi, beforeEach } from "vitest";

const mockAtomic = vi.fn().mockImplementation(async (input: any) => ({
  id: input.idempotencyKey || "consultation-mock-123",
  isDuplicate: false,
  portalToken: "tok",
  portalExpiresAt: new Date(),
  confirmationToken: "ctok",
}));

let txCreatedDocs: Array<{ ref: any; data: any }> = [];

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn((colName: string) => ({
      _col: colName,
      doc: vi.fn((docId: string) => ({
        _col: colName,
        id: docId,
        get: vi.fn().mockResolvedValue({ exists: false, data: () => ({}) }),
        set: vi.fn().mockResolvedValue(undefined),
        update: vi.fn().mockResolvedValue(undefined),
      })),
    })),
    runTransaction: vi.fn(async (fn: any) => {
      const tx = {
        get: vi.fn().mockResolvedValue({ exists: false }),
        create: vi.fn((ref: any, data: any) => {
          txCreatedDocs.push({ ref, data });
        }),
        set: vi.fn(),
        update: vi.fn(),
      };
      return await fn(tx);
    }),
  },
}));

vi.mock("./db.js", () => ({
  createConsultationRequest: vi.fn().mockResolvedValue("req-123"),
  createConsultationActivity: vi.fn().mockResolvedValue(undefined),
  getConsultationRequestById: vi.fn(),
  listUsers: vi.fn().mockResolvedValue([]),
  createOperatorNotification: vi.fn().mockResolvedValue(undefined),
  queueLeadAutomations: vi.fn().mockResolvedValue(undefined),
  recordReferralUsage: vi.fn().mockResolvedValue(undefined),
  validateReferralCode: vi.fn().mockResolvedValue({ valid: false }),
  createAuditLog: vi.fn().mockResolvedValue("log-1"),
}));

vi.mock("./rateLimit.js", () => ({
  assertRateLimit: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("./_core/supabase.js", () => ({
  isSupabaseConfigured: () => false,
  getSupabaseClient: () => ({}),
}));

vi.mock("./db/autoAssign.dedup.js", () => ({
  findLegacyLeadIdOutsideTx: vi.fn().mockResolvedValue(null),
  findDuplicateInTx: vi.fn().mockResolvedValue({ isDuplicate: false }),
  checkDuplicateLead: vi.fn().mockResolvedValue({ isDuplicate: false }),
  recordLeadGuard: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("./db/rateGuard.js", () => ({
  checkPhoneRateGuard: vi.fn().mockResolvedValue({ allowed: true }),
  rateGuard: { checkPhoneRateGuard: vi.fn().mockResolvedValue({ allowed: true }) },
}));

vi.mock("./db/slaConfig.js", () => ({
  getSlaMinutes: vi.fn().mockResolvedValue(60),
}));

vi.mock("./db/autoAssign.js", () => ({
  checkDuplicateLead: vi.fn().mockResolvedValue({ isDuplicate: false }),
  autoAssignLead: vi.fn().mockResolvedValue(undefined),
  createConsultationAtomic: (...args: any[]) => mockAtomic(...args),
}));

import { appRouter } from "./routers.js";

describe("consultations.storeIntake: 신청 창 입력 저장 두 층 검증", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    txCreatedDocs = [];
  });

  const futureDate = new Date(Date.now() + 24 * 3600 * 1000).toISOString();

  // (i) 층: 라우터 -> createConsultationAtomic 에 넘어가는 입력(목)
  describe("Layer (i): Router -> createConsultationAtomic schema & input", () => {
    it("create({ intakeIntent: 'apply', interestCategories, contactPreference.note }) -> createConsultationAtomic 에 온전히 전달", async () => {
      const caller = appRouter.createCaller({
        user: null,
        req: { ip: "127.0.0.1", protocol: "https", headers: {} } as any,
        res: { clearCookie: vi.fn() } as any,
      });

      const res = await caller.consultations.create({
        idempotencyKey: "11111111-1111-4111-8111-111111111111",
        name: "신청고객",
        phone: "010-1234-5678",
        preferredAt: futureDate,
        intakeIntent: "apply",
        planJson: {
          productIds: ["icon-ice-water-purifier"],
          monthlyTotal: 38900,
          interestCategories: ["water", "air"],
        },
        contactPreference: {
          mode: "call",
          channels: ["sms"],
          note: "저녁 7시 이후",
        },
        consent: true,
      });

      expect(res.id).toBeDefined();
      expect(mockAtomic).toHaveBeenCalledTimes(1);
      const passedInput = mockAtomic.mock.calls[0][0];
      expect(passedInput.intakeIntent).toBe("apply");
      expect(passedInput.planJson.interestCategories).toEqual(["water", "air"]);
      expect(passedInput.contactPreference.note).toBe("저녁 7시 이후");
    });

    it("interestCategories 6개 -> 입력 거부 (Zod validation error)", async () => {
      const caller = appRouter.createCaller({
        user: null,
        req: { ip: "127.0.0.1", protocol: "https", headers: {} } as any,
        res: { clearCookie: vi.fn() } as any,
      });

      await expect(
        caller.consultations.create({
          idempotencyKey: "22222222-2222-4222-8222-222222222222",
          name: "초과고객",
          phone: "010-1234-5678",
          preferredAt: futureDate,
          planJson: {
            productIds: ["purifier-1"],
            monthlyTotal: 30000,
            interestCategories: ["cat-1", "cat-2", "cat-3", "cat-4", "cat-5", "cat-6"],
          },
          consent: true,
        })
      ).rejects.toThrow();
    });

    it("intakeIntent 'buy' -> 입력 거부 (enum 불일치)", async () => {
      const caller = appRouter.createCaller({
        user: null,
        req: { ip: "127.0.0.1", protocol: "https", headers: {} } as any,
        res: { clearCookie: vi.fn() } as any,
      });

      await expect(
        caller.consultations.create({
          idempotencyKey: "33333333-3333-4333-8333-333333333333",
          name: "잘못된의도",
          phone: "010-1234-5678",
          preferredAt: futureDate,
          intakeIntent: "buy" as any,
          planJson: {
            productIds: ["purifier-1"],
            monthlyTotal: 30000,
          },
          consent: true,
        })
      ).rejects.toThrow();
    });

    it("source 객체 { cta: 'form', channel: 'store', intent: 'apply', path: '/product/x' } 통과", async () => {
      const caller = appRouter.createCaller({
        user: null,
        req: { ip: "127.0.0.1", protocol: "https", headers: {} } as any,
        res: { clearCookie: vi.fn() } as any,
      });

      const sourceObj = { cta: "form", channel: "store", intent: "apply", path: "/product/x" };
      await caller.consultations.create({
        idempotencyKey: "44444444-4444-4444-8444-444444444444",
        name: "소스고객",
        phone: "010-1234-5678",
        preferredAt: futureDate,
        source: sourceObj,
        planJson: {
          productIds: ["purifier-1"],
          monthlyTotal: 30000,
        },
        consent: true,
      });

      expect(mockAtomic).toHaveBeenCalledWith(
        expect.objectContaining({
          source: sourceObj,
        })
      );
    });
  });

  // (ii) 층: 실제 createConsultationAtomic 을 가짜 Firestore tx 로 직접 호출
  describe("Layer (ii): Real createConsultationAtomic with fake Firestore tx", () => {
    it("문서에 intakeIntent·planJson.interestCategories·contactPreference.note 온전히 저장", async () => {
      const { createConsultationAtomic } = await vi.importActual<typeof import("./db/autoAssign.js")>("./db/autoAssign.js");

      await createConsultationAtomic({
        idempotencyKey: "55555555-5555-4555-8555-555555555555",
        name: "원자적고객",
        phone: "010-9876-5432",
        preferredAt: new Date(Date.now() + 3600000),
        intakeIntent: "apply",
        planJson: {
          productIds: ["icon-ice-water-purifier"],
          monthlyTotal: 38900,
          interestCategories: ["water", "air"],
        },
        contactPreference: {
          mode: "call",
          channels: ["sms"],
          note: "저녁 7시 이후",
        },
      });

      const consultDoc = txCreatedDocs.find((d) => d.data && d.data.planJson && Array.isArray(d.data.planJson.productIds));
      expect(consultDoc).toBeDefined();
      expect(consultDoc?.data.intakeIntent).toBe("apply");
      expect(consultDoc?.data.planJson.interestCategories).toEqual(["water", "air"]);
      expect(consultDoc?.data.contactPreference.note).toBe("저녁 7시 이후");
    });

    it("intakeIntent 없으면 null 로 저장", async () => {
      const { createConsultationAtomic } = await vi.importActual<typeof import("./db/autoAssign.js")>("./db/autoAssign.js");

      await createConsultationAtomic({
        idempotencyKey: "66666666-6666-4666-8666-666666666666",
        name: "미지정고객",
        phone: "010-9876-5432",
        preferredAt: new Date(Date.now() + 3600000),
        planJson: {
          productIds: ["icon-ice-water-purifier"],
          monthlyTotal: 38900,
        },
      });

      const consultDoc = txCreatedDocs.find((d) => d.data && d.data.planJson && Array.isArray(d.data.planJson.productIds));
      expect(consultDoc).toBeDefined();
      expect(consultDoc?.data.intakeIntent).toBeNull();
    });
  });
});
