import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  generateRandomReferralCode,
  REFERRAL_RANDOM_CHARS,
} from "./db/referralCodeGenerator.js";

const mockCreateAuditLog = vi.fn();
const mockCreateReferralCode = vi.fn();
const mockListOrganizationUnits = vi.fn();
const mockGenerateUniqueReferralCode = vi.fn();

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn((col: string) => {
      if (col === "organizationUnits") {
        return {
          doc: (id: string) => ({
            get: async () => {
              const units = (await mockListOrganizationUnits()) || [];
              const u = units.find((x: any) => x.id === id);
              return {
                id,
                exists: Boolean(u),
                data: () => u,
              };
            },
          }),
        };
      }
      return { doc: () => ({ get: async () => ({ exists: false }) }) };
    }),
  },
}));

vi.mock("./db.js", () => ({
  createAuditLog: (...args: any[]) => mockCreateAuditLog(...args),
  createReferralCode: (...args: any[]) => mockCreateReferralCode(...args),
  listOrganizationUnits: () => mockListOrganizationUnits(),
  generateUniqueReferralCode: () => mockGenerateUniqueReferralCode(),
  listReferralCodes: vi.fn().mockResolvedValue([]),
  listOperationsLeads: vi.fn(),
  listStaffUsers: vi.fn(),
  getOperationsLead: vi.fn(),
  updateOperationsLead: vi.fn(),
  addOperationsNote: vi.fn(),
  createLeadSurvey: vi.fn(),
  approveConsultationAsPartner: vi.fn(),
  rejectConsultationAsPartner: vi.fn(),
  setReferralCodeEnabled: vi.fn(),
  listReferralUsages: vi.fn(),
  ensureMessageTemplates: vi.fn(),
}));

vi.mock("./db/business.org.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./db/business.org.js")>();
  return {
    ...actual,
    listOrganizationUnits: () => mockListOrganizationUnits(),
  };
});

vi.mock("./db/partnerReferrals.js", () => ({
  generateUniqueReferralCode: () => mockGenerateUniqueReferralCode(),
  changeReferralCode: vi.fn(),
}));

vi.mock("./leadAccessHelpers.js", () => ({
  assertLeadAccessById: vi.fn(),
}));

import { partnerAdminRouter } from "./routers/partnerAdmin.js";

describe("referralCode.random — 추천인 코드 난수 생성 및 수동 발급 검증", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("1. 생성된 코드가 /^CW[A-HJ-KM-NP-Z2-9]{6}$/ 정규식 형식과 일치한다", () => {
    const code = generateRandomReferralCode();
    expect(code).toMatch(/^CW[A-HJ-KM-NP-Z2-9]{6}$/);
  });

  it("2. 1000번 생성 시 헷갈리는 글자(0, O, 1, I, L)가 전혀 포함되지 않는다", () => {
    const forbidden = ["0", "O", "1", "I", "L", "o", "i", "l"];
    const regex = /^CW[A-HJ-KM-NP-Z2-9]{6}$/;

    for (let i = 0; i < 1000; i++) {
      const code = generateRandomReferralCode();
      expect(code).toMatch(regex);
      for (const char of forbidden) {
        expect(code.includes(char)).toBe(false);
      }
    }
  });

  it("3. crypto(node:crypto randomInt)를 사용하여 Math.random을 0으로 고정해도 결과가 다양하다", () => {
    const mathSpy = vi.spyOn(Math, "random").mockReturnValue(0);
    try {
      const generated = new Set<string>();
      for (let i = 0; i < 20; i++) {
        generated.add(generateRandomReferralCode());
      }
      expect(generated.size).toBeGreaterThan(1);
    } finally {
      mathSpy.mockRestore();
    }
  });

  it("4. createReferralCode: 지점 code가 없는 지점도 발급 성공, 감사 1회 기록, 감사에 전화번호 없음", async () => {
    const caller = partnerAdminRouter.createCaller({
      user: {
        id: "pres-1",
        openId: "president-openid",
        email: "president@coway.test",
        role: "president",
        branchId: "branch-no-code",
      },
      branchScope: { kind: "all" },
    } as any);

    mockListOrganizationUnits.mockResolvedValue([
      { id: "branch-no-code", name: "강남지점", code: "", unitType: "branch", active: 1 },
    ]);
    mockGenerateUniqueReferralCode.mockResolvedValue("CW9X4K2A");
    mockCreateReferralCode.mockResolvedValue({ id: "CW9X4K2A" });
    mockCreateAuditLog.mockResolvedValue(undefined);

    const res = await caller.createReferralCode({
      branchId: "branch-no-code",
      ownerName: "홍길동",
      phone: "010-1234-5678",
    });

    expect(res).toEqual({ code: "CW9X4K2A" });
    expect(mockCreateReferralCode).toHaveBeenCalledWith({
      code: "CW9X4K2A",
      label: "강남지점 홍길동",
      ownerName: "홍길동",
      phone: "010-1234-5678",
      branchId: "branch-no-code",
    });

    expect(mockCreateAuditLog).toHaveBeenCalledTimes(1);
    const auditArg = mockCreateAuditLog.mock.calls[0][0];
    expect(auditArg.action).toBe("referral.manual_issue");
    expect(auditArg.entityType).toBe("referralCode");
    expect(auditArg.entityId).toBe("CW9X4K2A");
    expect(auditArg.afterJson).toEqual({
      branchId: "branch-no-code",
      ownerName: "홍길동",
    });
    expect(auditArg.afterJson).not.toHaveProperty("phone");
    expect(JSON.stringify(auditArg)).not.toContain("010-1234-5678");
  });

  it("5. createReferralCode: 존재하지 않는 지점인 경우 BAD_REQUEST 에러 발생", async () => {
    const caller = partnerAdminRouter.createCaller({
      user: {
        id: "pres-1",
        openId: "president-openid",
        role: "president",
      },
      branchScope: { kind: "all" },
    } as any);

    mockListOrganizationUnits.mockResolvedValue([
      { id: "branch-exist", name: "종로지점", code: "JONGRO", unitType: "branch", active: 1 },
    ]);

    await expect(
      caller.createReferralCode({
        branchId: "non-existent-branch",
        ownerName: "김철수",
        phone: "010-9876-5432",
      })
    ).rejects.toThrow("존재하지 않는 지점입니다.");
  });
});
