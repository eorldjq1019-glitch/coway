import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../db/partnerSettings.js", async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  return {
    ...actual,
    savePartnerCommission: vi.fn(),
  };
});

vi.mock("../db.js", async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  return {
    ...actual,
    createAuditLog: vi.fn(),
  };
});

import { partnerAdminRouter } from "./partnerAdmin.js";
import { savePartnerCommission } from "../db/partnerSettings.js";
import { createAuditLog } from "../db.js";

describe("partnerAdminRouter — saveCommission", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const ALL_CATEGORIES = [
    "정수기", "공기청정기", "비데", "연수기", "매트리스",
    "의류청정기", "전기레인지", "안마의자", "가습기", "제습기",
    "에어컨", "음식물처리기", "원바디", "안마베드", "침대프레임",
  ] as const;

  const validCommission = {
    perUnitKrw: 180000,
    byCategory: Object.fromEntries(ALL_CATEGORIES.map((c) => [c, c === "정수기" ? 200000 : 180000])),
    withholdingRate: 0.033,
    asOf: "2026-09",
  };

  it("1. president 아닌 권한(manager, admin)으로 호출 시 403 FORBIDDEN 발생", async () => {
    const managerCaller = partnerAdminRouter.createCaller({
      user: { openId: "mgr-1", role: "manager", branchId: "gangnam" },
    } as any);

    await expect(managerCaller.saveCommission(validCommission)).rejects.toThrow(
      "사장님(대표) 이상의 권한이 필요합니다.",
    );

    const adminCaller = partnerAdminRouter.createCaller({
      user: { openId: "adm-1", role: "admin", branchId: "hq" },
    } as any);

    await expect(adminCaller.saveCommission(validCommission)).rejects.toThrow(
      "사장님(대표) 이상의 권한이 필요합니다.",
    );

    expect(savePartnerCommission).not.toHaveBeenCalled();
    expect(createAuditLog).not.toHaveBeenCalled();
  });

  it("2. 정상 입력 시 siteSettings/commission 저장 함수 호출 및 success 반환", async () => {
    vi.mocked(savePartnerCommission).mockResolvedValueOnce(undefined as never);
    vi.mocked(createAuditLog).mockResolvedValueOnce(undefined as never);

    const caller = partnerAdminRouter.createCaller({
      user: { openId: "pres-1", email: "pres@coway.test", role: "president" },
    } as any);

    const result = await caller.saveCommission(validCommission);

    expect(result).toEqual({ success: true });
    expect(savePartnerCommission).toHaveBeenCalledWith(validCommission);
  });

  it("3. 음수 및 소수 단가 거부 (zod validation error)", async () => {
    const caller = partnerAdminRouter.createCaller({
      user: { openId: "pres-1", role: "president" },
    } as any);

    await expect(
      caller.saveCommission({
        ...validCommission,
        perUnitKrw: -5000,
      }),
    ).rejects.toThrow();

    await expect(
      caller.saveCommission({
        ...validCommission,
        perUnitKrw: 180000.5,
      }),
    ).rejects.toThrow();

    expect(savePartnerCommission).not.toHaveBeenCalled();
  });

  it("4. asOf 형식 오류 거부 (YYYY-MM 정규식 위반 시 zod validation error)", async () => {
    const caller = partnerAdminRouter.createCaller({
      user: { openId: "pres-1", role: "president" },
    } as any);

    await expect(
      caller.saveCommission({
        ...validCommission,
        asOf: "2026-9",
      }),
    ).rejects.toThrow();

    await expect(
      caller.saveCommission({
        ...validCommission,
        asOf: "invalid-date",
      }),
    ).rejects.toThrow();

    expect(savePartnerCommission).not.toHaveBeenCalled();
  });

  it("5. 저장 후 감사로그 1건 생성 (action: partner_commission_updated)", async () => {
    vi.mocked(savePartnerCommission).mockResolvedValueOnce(undefined as never);
    vi.mocked(createAuditLog).mockResolvedValueOnce(undefined as never);

    const caller = partnerAdminRouter.createCaller({
      user: { openId: "pres-1", email: "pres@coway.test", role: "president" },
    } as any);

    await caller.saveCommission(validCommission);

    expect(createAuditLog).toHaveBeenCalledTimes(1);
    expect(createAuditLog).toHaveBeenCalledWith({
      action: "partner_commission_updated",
      actorId: "pres-1",
      actorEmail: "pres@coway.test",
      entityType: "site_settings",
      entityId: "commission",
      afterJson: validCommission,
    });
  });
});
