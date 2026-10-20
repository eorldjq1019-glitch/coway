import { describe, expect, it, vi, beforeEach } from "vitest";

const orgDocs = new Map<string, any>();
let listDbCallCount = 0;

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn((col: string) => {
      if (col === "organizationUnits") {
        return {
          orderBy: () => ({
            get: async () => {
              listDbCallCount++;
              const docs = Array.from(orgDocs.entries()).map(([id, d]) => ({
                id,
                data: () => d,
              }));
              return { docs };
            },
          }),
          doc: (id: string) => ({
            get: async () => {
              const d = orgDocs.get(id);
              return { id, exists: d !== undefined, data: () => d };
            },
            update: async (patch: any) => {
              const curr = orgDocs.get(id) || {};
              orgDocs.set(id, { ...curr, ...patch });
            },
            delete: async () => { orgDocs.delete(id); },
          }),
          where: () => ({ limit: () => ({ get: async () => ({ empty: true, docs: [] }) }), get: async () => ({ empty: true, size: 0, docs: [] }) }),
        };
      }
      return {
        doc: () => ({ get: async () => ({ exists: false, data: () => ({}) }), set: async () => {}, update: async () => {}, delete: async () => {} }),
        where: () => ({ limit: () => ({ get: async () => ({ empty: true, docs: [] }) }), get: async () => ({ empty: true, size: 0, docs: [] }) }),
        add: async () => ({ id: "mock-id" }),
      };
    }),
  },
}));

vi.mock("./db.js", () => ({
  createAuditLog: vi.fn(async () => {}),
  createReferralCode: vi.fn(async () => {}),
  getUserByOpenId: vi.fn(async (openId: string) => ({ id: "u1", openId, role: "agent", branchId: "branch-new" })),
  upsertUser: vi.fn(async () => {}),
  updateOrganizationUnit: vi.fn(async (id: string, patch: any) => {
    const curr = orgDocs.get(id) || {};
    orgDocs.set(id, { ...curr, ...patch });
  }),
  validateReferralCode: vi.fn(async () => ({ valid: true })),
  listOperationNotes: vi.fn(async () => []),
  listConsultationRequests: vi.fn(async () => []),
  listProductCompatibilityRules: vi.fn(async () => []),
  listPromotionRules: vi.fn(async () => []),
  listScheduledPublications: vi.fn(async () => []),
  listOrganizationUnits: (...args: any[]) => (listOrganizationUnits as any)(...args),
}));

vi.mock("./db/collections.js", () => ({
  consultationDoc: vi.fn(() => ({ set: vi.fn(async () => {}) })),
  activitiesOf: vi.fn(() => ({ add: vi.fn(async () => {}) })),
}));

vi.mock("./db/partnerReferrals.js", () => ({
  generateUniqueReferralCode: vi.fn(async () => "REF-FRESH-1"),
}));

vi.mock("./db/slaConfig.js", () => ({
  getSlaMinutes: vi.fn(async () => 60),
}));

vi.mock("./db/leadCrypto.js", () => ({
  encryptLeadField: vi.fn((v: string) => v),
  computePhoneHash: vi.fn((v: string) => v),
  maskDisplayName: vi.fn((v: string) => v),
}));

import { getOrganizationUnitFresh, listOrganizationUnits } from "./db/business.org.js";
import { partnerAdminRouter } from "./routers/partnerAdmin.js";
import { adminRouter } from "./routers/admin.js";
import { adminOpsRouter } from "./routers/adminOps.js";
import { router } from "./_core/trpc.js";
import { createManualConsultation } from "./procedures/manualConsultation.js";

const manualConsultationRouter = router({ createManualConsultation });

describe("READ3: getOrganizationUnitFresh and cache isolation", () => {
  beforeEach(() => {
    orgDocs.clear();
    listDbCallCount = 0;
    listOrganizationUnits.clearCache();
    vi.clearAllMocks();
  });

  it("1. getOrganizationUnitFresh: 캐시 없이 문서 1건 조회, 삭제 표시면 null", async () => {
    orgDocs.set("b1", { name: "강남", unitType: "branch", code: "GN", active: 1 });
    orgDocs.set("b-del", { name: "삭제됨", unitType: "branch", code: "DEL", active: 0, deleted: true });

    const fresh1 = await getOrganizationUnitFresh("b1");
    expect(fresh1).toMatchObject({ id: "b1", name: "강남", unitType: "branch", code: "GN", active: 1 });

    const freshDel = await getOrganizationUnitFresh("b-del");
    expect(freshDel).toBeNull();

    const notFound = await getOrganizationUnitFresh("non-existent");
    expect(notFound).toBeNull();
  });

  it("2. listOrganizationUnits: TTL 60초 캐시 및 clearCache 확인", async () => {
    orgDocs.set("b1", { name: "강남", unitType: "branch", code: "GN", active: 1 });
    const list1 = await listOrganizationUnits();
    expect(list1).toHaveLength(1);
    expect(listDbCallCount).toBe(1);

    // 캐시 내 재호출 시 DB 읽기 카운트 불변
    const list2 = await listOrganizationUnits();
    expect(list2).toHaveLength(1);
    expect(listDbCallCount).toBe(1);

    listOrganizationUnits.clearCache();
    await listOrganizationUnits();
    expect(listDbCallCount).toBe(2);
  });

  it("3. 목록 캐시가 채워진 뒤 새 지점 생성 시: createReferralCode·admin.setUserBranch·수동상담 통과", async () => {
    orgDocs.set("b-old", { name: "기존지점", unitType: "branch", code: "OLD", active: 1 });
    // 목록 캐시 채우기
    await listOrganizationUnits();
    expect(listDbCallCount).toBe(1);

    // 새 지점을 Firestore에 직접 추가 (목록 캐시는 여전히 b-old 만 가짐)
    orgDocs.set("b-new", { name: "신규지점", unitType: "branch", code: "NEW", active: 1 });
    const cachedList = await listOrganizationUnits();
    expect(cachedList.find((u) => u.id === "b-new")).toBeUndefined(); // 캐시엔 아직 없음

    // (a) partnerAdmin.createReferralCode
    const partnerCaller = partnerAdminRouter.createCaller({ user: { openId: "pres-1", role: "president" } } as any);
    const refRes = await partnerCaller.createReferralCode({ branchId: "b-new", ownerName: "신규지점장", phone: "010-1234-5678" });
    expect(refRes.code).toBe("REF-FRESH-1");

    // (b) admin.setUserBranch
    const adminCaller = adminRouter.createCaller({ user: { openId: "pres-1", role: "president" } } as any);
    const branchRes = await adminCaller.setUserBranch({ openId: "u1", branchId: "b-new" });
    expect(branchRes).toEqual({ success: true });

    // (c) createManualConsultation
    const manualCaller = manualConsultationRouter.createCaller({ user: { openId: "pres-1", role: "president" } } as any);
    const consultRes = await manualCaller.createManualConsultation({ name: "김고객", phone: "010-9999-8888", branchId: "b-new" });
    expect(consultRes.success).toBe(true);
  });

  it("4. 존재하지 않는 지점 ID 전달 시 BAD_REQUEST '존재하지 않는 지점입니다.' 거절", async () => {
    const partnerCaller = partnerAdminRouter.createCaller({ user: { openId: "pres-1", role: "president" } } as any);
    await expect(partnerCaller.createReferralCode({ branchId: "ghost", ownerName: "유령", phone: "010-0000-0000" })).rejects.toThrow("존재하지 않는 지점입니다.");

    const adminCaller = adminRouter.createCaller({ user: { openId: "pres-1", role: "president" } } as any);
    await expect(adminCaller.setUserBranch({ openId: "u1", branchId: "ghost" })).rejects.toThrow("존재하지 않는 지점입니다.");

    const manualCaller = manualConsultationRouter.createCaller({ user: { openId: "pres-1", role: "president" } } as any);
    await expect(manualCaller.createManualConsultation({ name: "고객", phone: "010-1111-2222", branchId: "ghost" })).rejects.toThrow("존재하지 않는 지점입니다.");
  });

  it("5. adminOps.updateOrganizationUnit 호출 후 목록 캐시 무효화 및 재조회", async () => {
    orgDocs.set("b1", { name: "강남", unitType: "branch", code: "GN", active: 1 });
    await listOrganizationUnits();
    expect(listDbCallCount).toBe(1);

    const opsCaller = adminOpsRouter.createCaller({ user: { openId: "pres-1", role: "president" } } as any);
    await opsCaller.updateOrganizationUnit({ id: "b1", name: "강남본점" });

    // 캐시가 비워졌으므로 다음 listOrganizationUnits 호출은 DB를 다시 조회함
    await listOrganizationUnits();
    expect(listDbCallCount).toBe(2);
  });
});
