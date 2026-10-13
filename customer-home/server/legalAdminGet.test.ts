import { describe, expect, it, vi, beforeEach } from "vitest";

const mockGetLegalDoc = vi.fn();
const mockGetEffectiveLegalDoc = vi.fn();

vi.mock("./db/legalDocs.js", () => ({
  getLegalDoc: vi.fn((...args: unknown[]) => mockGetLegalDoc(...args)),
  getEffectiveLegalDoc: vi.fn((...args: unknown[]) => mockGetEffectiveLegalDoc(...args)),
  updateLegalDoc: vi.fn(),
  listLegalDocHistory: vi.fn(),
}));

vi.mock("./db.js", () => ({
  createAuditLog: vi.fn().mockResolvedValue(undefined),
}));

import { legalRouter } from "./routers/legal.js";

function makeContext(user?: any) {
  return {
    user: user ?? null,
    req: { headers: {}, ip: "127.0.0.1" } as any,
    res: {} as any,
  };
}

describe("FX-FIX22: legal.getForAdmin 라우터 권한 및 최신 저장본 반환 검증", () => {
  const presidentUser = {
    id: "user-pres",
    openId: "open-pres",
    email: "pres@coway.test",
    name: "총괄대표",
    role: "president",
  };

  const agentUser = {
    id: "user-agent",
    openId: "open-agent",
    email: "agent@coway.test",
    name: "일반상담원",
    role: "agent",
  };

  beforeEach(() => {
    mockGetLegalDoc.mockReset();
    mockGetEffectiveLegalDoc.mockReset();
  });

  it("getForAdmin 은 대표(president) 호출 시 getLegalDoc(최신 저장본) 결과를 돌려주고 getEffectiveLegalDoc 은 0회 호출된다", async () => {
    const latestDoc = {
      docId: "privacy_policy",
      title: "개인정보처리방침",
      contentMd: "미래 시행 예정 최신 약관 본문",
      version: 3,
      effectiveDate: "2026-12-31",
      updatedAt: "2026-10-14T00:00:00.000Z",
      updatedBy: "pres@coway.test",
    };
    mockGetLegalDoc.mockResolvedValue(latestDoc);

    const caller = legalRouter.createCaller(makeContext(presidentUser));
    const result = await caller.getForAdmin({ docId: "privacy_policy" });

    expect(result).toEqual(latestDoc);
    expect(mockGetLegalDoc).toHaveBeenCalledTimes(1);
    expect(mockGetLegalDoc).toHaveBeenCalledWith("privacy_policy");
    expect(mockGetEffectiveLegalDoc).toHaveBeenCalledTimes(0);
  });

  it("상담원(agent) 호출 시 FORBIDDEN 에러로 차단된다", async () => {
    const caller = legalRouter.createCaller(makeContext(agentUser));
    await expect(caller.getForAdmin({ docId: "privacy_policy" })).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    expect(mockGetLegalDoc).toHaveBeenCalledTimes(0);
    expect(mockGetEffectiveLegalDoc).toHaveBeenCalledTimes(0);
  });

  it("고객용 get 은 여전히 getEffectiveLegalDoc 을 사용한다", async () => {
    const effectiveDoc = {
      docId: "privacy_policy",
      title: "개인정보처리방침",
      contentMd: "현재 시행 중인 약관 본문",
      version: 2,
      effectiveDate: "2026-09-01",
      updatedAt: "2026-09-01T00:00:00.000Z",
      updatedBy: "pres@coway.test",
      upcoming: null,
    };
    mockGetEffectiveLegalDoc.mockResolvedValue(effectiveDoc);

    const caller = legalRouter.createCaller(makeContext(null));
    const result = await caller.get({ docId: "privacy_policy" });

    expect(result).toEqual(effectiveDoc);
    expect(mockGetEffectiveLegalDoc).toHaveBeenCalledTimes(1);
    expect(mockGetEffectiveLegalDoc).toHaveBeenCalledWith("privacy_policy");
    expect(mockGetLegalDoc).toHaveBeenCalledTimes(0);
  });
});
