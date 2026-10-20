import { describe, it, expect, vi, beforeEach } from "vitest";

const mockSet = vi.fn();
const mockAddActivity = vi.fn();
const mockCreateAuditLog = vi.fn();
const mockValidateReferralCode = vi.fn();

const orgUnitMap: Record<string, any> = {
  gangnam: { name: "강남지점", unitType: "branch", active: 1 },
  busan: { name: "부산지점", unitType: "branch", active: 1 },
};

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn((col: string) => {
      if (col === "organizationUnits") {
        return {
          doc: (id: string) => ({
            get: async () => ({
              id,
              exists: Boolean(orgUnitMap[id]),
              data: () => orgUnitMap[id],
            }),
          }),
        };
      }
      return { doc: () => ({ get: async () => ({ exists: false }) }) };
    }),
  },
}));

vi.mock("./db/collections.js", () => ({
  consultationDoc: vi.fn(() => ({
    set: mockSet,
  })),
  activitiesOf: vi.fn(() => ({
    add: mockAddActivity,
  })),
}));

vi.mock("./db.js", () => ({
  createAuditLog: (...args: any[]) => mockCreateAuditLog(...args),
  validateReferralCode: (...args: any[]) => mockValidateReferralCode(...args),
}));

vi.mock("./db/business.org.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./db/business.org.js")>();
  return {
    ...actual,
    listOrganizationUnits: vi.fn().mockResolvedValue([
      { id: "gangnam", name: "강남지점", unitType: "branch", active: 1 },
      { id: "busan", name: "부산지점", unitType: "branch", active: 1 },
    ]),
  };
});

import { router } from "./_core/trpc.js";
import { createManualConsultation } from "./procedures/manualConsultation.js";

const testRouter = router({ createManualConsultation });

describe("manualConsultation.referral (RW3)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("(a) agent + referralCode → FORBIDDEN, 상담 set 0회", async () => {
    mockValidateReferralCode.mockResolvedValueOnce({
      valid: true,
      code: "PARTNER-GANGNAM",
      branchId: "gangnam",
    });

    const caller = testRouter.createCaller({
      user: { openId: "agent-1", role: "agent", branchId: "gangnam" },
      req: { ip: "127.0.0.1" },
    } as any);

    await expect(
      caller.createManualConsultation({
        name: "고객A",
        phone: "010-1111-2222",
        referralCode: "PARTNER-GANGNAM",
      })
    ).rejects.toThrow("소개 파트너 지정은 팀장 이상만 할 수 있습니다.");

    expect(mockSet).toHaveBeenCalledTimes(0);
  });

  it("(b) manager + 같은 지점 코드 → 성공, 저장 문서 referralCode·referralTrack 'referral'", async () => {
    mockValidateReferralCode.mockResolvedValueOnce({
      valid: true,
      code: "PARTNER-GANGNAM",
      branchId: "gangnam",
    });

    const caller = testRouter.createCaller({
      user: { openId: "mgr-1", role: "manager", branchId: "gangnam" },
      req: { ip: "127.0.0.1" },
    } as any);

    const res = await caller.createManualConsultation({
      name: "고객B",
      phone: "010-2222-3333",
      referralCode: "PARTNER-GANGNAM",
    });

    expect(res.success).toBe(true);
    expect(mockSet).toHaveBeenCalledTimes(1);
    const saved = mockSet.mock.calls[0][0];
    expect(saved.referralCode).toBe("PARTNER-GANGNAM");
    expect(saved.referralTrack).toBe("referral");
  });

  it("(c) manager + 다른 지점 코드 → FORBIDDEN, set 0회", async () => {
    mockValidateReferralCode.mockResolvedValueOnce({
      valid: true,
      code: "PARTNER-BUSAN",
      branchId: "busan",
    });

    const caller = testRouter.createCaller({
      user: { openId: "mgr-1", role: "manager", branchId: "gangnam" },
      req: { ip: "127.0.0.1" },
    } as any);

    await expect(
      caller.createManualConsultation({
        name: "고객C",
        phone: "010-3333-4444",
        referralCode: "PARTNER-BUSAN",
      })
    ).rejects.toThrow("다른 지점 파트너는 소개 파트너로 지정할 수 없습니다.");

    expect(mockSet).toHaveBeenCalledTimes(0);
  });

  it("(d) president + 다른 지점 코드 → 성공", async () => {
    mockValidateReferralCode.mockResolvedValueOnce({
      valid: true,
      code: "PARTNER-BUSAN",
      branchId: "busan",
    });

    const caller = testRouter.createCaller({
      user: { openId: "pres-1", role: "president" },
      req: { ip: "127.0.0.1" },
    } as any);

    const res = await caller.createManualConsultation({
      name: "고객D",
      phone: "010-4444-5555",
      referralCode: "PARTNER-BUSAN",
      branchId: "gangnam",
    });

    expect(res.success).toBe(true);
    expect(mockSet).toHaveBeenCalledTimes(1);
    const saved = mockSet.mock.calls[0][0];
    expect(saved.referralCode).toBe("PARTNER-BUSAN");
    expect(saved.referralTrack).toBe("referral");
  });

  it("(e) agent + referralCode 없음 → 성공(기존 동작)", async () => {
    const caller = testRouter.createCaller({
      user: { openId: "agent-1", role: "agent", branchId: "gangnam" },
      req: { ip: "127.0.0.1" },
    } as any);

    const res = await caller.createManualConsultation({
      name: "고객E",
      phone: "010-5555-6666",
    });

    expect(res.success).toBe(true);
    expect(mockSet).toHaveBeenCalledTimes(1);
    const saved = mockSet.mock.calls[0][0];
    expect(saved.referralCode).toBeNull();
    expect(saved.referralTrack).toBeNull();
  });

  it("(f) 코드 branchId 가 없는(null) 코드 + manager → 성공", async () => {
    mockValidateReferralCode.mockResolvedValueOnce({
      valid: true,
      code: "PARTNER-NOBRANCH",
      branchId: null,
    });

    const caller = testRouter.createCaller({
      user: { openId: "mgr-1", role: "manager", branchId: "gangnam" },
      req: { ip: "127.0.0.1" },
    } as any);

    const res = await caller.createManualConsultation({
      name: "고객F",
      phone: "010-6666-7777",
      referralCode: "PARTNER-NOBRANCH",
    });

    expect(res.success).toBe(true);
    expect(mockSet).toHaveBeenCalledTimes(1);
    const saved = mockSet.mock.calls[0][0];
    expect(saved.referralCode).toBe("PARTNER-NOBRANCH");
    expect(saved.referralTrack).toBe("referral");
  });
});
