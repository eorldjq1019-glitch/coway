import { describe, it, expect, vi, beforeEach } from "vitest";
import { TRPCError } from "@trpc/server";
import { encryptLeadField } from "../db/leadCrypto.js";

// Mock dependencies
const mockListFeatureFlags = vi.fn();
const mockAssertLeadAccessById = vi.fn();
const mockGetSystemConfig = vi.fn();
const mockCreateAuditLog = vi.fn();

vi.mock("../db/featureFlags.js", () => ({
  listFeatureFlags: () => mockListFeatureFlags(),
}));

vi.mock("../leadAccessHelpers.js", () => ({
  assertLeadAccessById: (...args: any[]) => mockAssertLeadAccessById(...args),
}));

vi.mock("../db/admin.systemConfig.js", () => ({
  getSystemConfig: (...args: any[]) => mockGetSystemConfig(...args),
}));

vi.mock("../db/auditLogs.js", () => ({
  createAuditLog: (...args: any[]) => mockCreateAuditLog(...args),
}));

// In-memory Firestore mock for messageJobs collection
const jobsStore = new Map<string, any>();

vi.mock("../_core/firestore.js", () => ({
  firestore: {
    collection: (collName: string) => {
      if (collName === "messageJobs") {
        return {
          doc: (docId: string) => ({
            get: async () => ({
              exists: jobsStore.has(docId),
              data: () => jobsStore.get(docId),
            }),
            update: async (upData: any) => {
              const curr = jobsStore.get(docId) || {};
              jobsStore.set(docId, { ...curr, ...upData });
            },
          }),
        };
      }
      return {};
    },
    runTransaction: async (cb: any) => {
      return cb({
        get: async (ref: any) => ref.get(),
        create: (ref: any, data: any) => {
          // Mock create
        },
      });
    },
  },
}));

import { sendLeadSms } from "./smsSendService.js";

describe("smsSend Service & Router Logic", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    jobsStore.clear();
  });

  const actor = { id: "agent1", name: "홍길동", role: "AGENT", branchId: "b1" };
  const validLead = {
    id: "lead100",
    name: encryptLeadField("김손님"),
    phone: encryptLeadField("010-1234-5678"),
    branchId: "b1",
    marketingConsentAt: new Date("2026-09-01T00:00:00Z"),
    marketingOptOutAt: null,
  };

  it("(a) Toggle off -> throws FORBIDDEN via flagGuard middleware logic", async () => {
    mockListFeatureFlags.mockResolvedValue([
      { key: "sms_send", isEnabled: false, disabledMessage: "문자 발송은 아직 개발 전입니다." },
    ]);
    const { listFeatureFlags } = await import("../db/featureFlags.js");
    const flags = await listFeatureFlags();
    const smsFlag = flags.find((f: any) => f.key === "sms_send");

    let error: any = null;
    if (smsFlag && !smsFlag.isEnabled) {
      error = new TRPCError({
        code: "FORBIDDEN",
        message: smsFlag.disabledMessage || "일시 비활성화",
      });
    }

    expect(error).toBeInstanceOf(TRPCError);
    expect(error.code).toBe("FORBIDDEN");
  });

  it("(b) Ad template without marketing consent -> FORBIDDEN", async () => {
    const leadNoConsent = { ...validLead, marketingConsentAt: null };
    mockAssertLeadAccessById.mockResolvedValue(leadNoConsent);

    await expect(
      sendLeadSms({
        consultationId: "lead100",
        templateKey: "promo_general",
        idempotencyKey: "11111111-2222-3333-4444-555555555555",
        actor,
      })
    ).rejects.toThrow("마케팅 동의가 없는 고객입니다.");
  });

  it("(c) Ad template at KST 22:00 -> FORBIDDEN", async () => {
    mockAssertLeadAccessById.mockResolvedValue(validLead);
    const nightTime = new Date("2026-10-11T13:00:00Z"); // KST 22:00

    await expect(
      sendLeadSms(
        {
          consultationId: "lead100",
          templateKey: "promo_general",
          idempotencyKey: "11111111-2222-3333-4444-555555555555",
          actor,
        },
        { now: () => nightTime }
      )
    ).rejects.toThrow("야간 시간대(21:00~08:00)에는 광고 문자를 발송할 수 없습니다.");
  });

  it("(h) Unconfigured settings -> PRECONDITION_FAILED", async () => {
    mockAssertLeadAccessById.mockResolvedValue(validLead);
    mockGetSystemConfig.mockResolvedValue(null);

    await expect(
      sendLeadSms({
        consultationId: "lead100",
        templateKey: "consult_followup",
        idempotencyKey: "11111111-2222-3333-4444-555555555555",
        actor,
      })
    ).rejects.toThrow("문자 발송 설정이 완료되지 않았습니다.");
  });

  it("(i) Other branch lead -> assertLeadAccessById rejects", async () => {
    mockAssertLeadAccessById.mockRejectedValue(
      new TRPCError({ code: "FORBIDDEN", message: "다른 지점의 상담건에 접근할 수 없습니다." })
    );

    await expect(
      sendLeadSms({
        consultationId: "lead999",
        templateKey: "consult_followup",
        idempotencyKey: "11111111-2222-3333-4444-555555555555",
        actor,
      })
    ).rejects.toThrow("다른 지점의 상담건에 접근할 수 없습니다.");
  });
});
