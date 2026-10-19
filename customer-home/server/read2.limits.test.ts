import { describe, it, expect, vi, beforeEach } from "vitest";

interface RecordedQuery {
  collection: string;
  where: Array<[string, string, any]>;
  orderBy: Array<[string, string | undefined]>;
  limit: number | null;
}

const queryLog: RecordedQuery[] = [];
const getCalls = { count: 0 };

function makeQuery(col: string, where: Array<[string, string, any]> = [], orderBy: Array<[string, string | undefined]> = [], limit: number | null = null) {
  const current: RecordedQuery = { collection: col, where, orderBy, limit };
  return {
    where: (field: string, op: string, val: any) => makeQuery(col, [...where, [field, op, val]], orderBy, limit),
    orderBy: (field: string, dir?: string) => makeQuery(col, where, [...orderBy, [field, dir]], limit),
    limit: (n: number) => makeQuery(col, where, orderBy, n),
    get: vi.fn(async () => {
      getCalls.count++;
      queryLog.push(current);
      if (where.some(([f]) => f === "code")) {
        return { docs: [], empty: true, size: 0 };
      }
      return {
        docs: [
          {
            id: "doc-1",
            ref: mockDoc("doc-1"),
            data: () => ({
              code: "TEST1",
              referralCode: "TEST1",
              role: "agent",
              openId: "user-1",
              name: "홍길동",
              unitType: "branch",
              createdAt: new Date(),
              updatedAt: new Date(),
              provider: "openai",
              model: "gpt-4o",
              callerType: "test",
              inputTokens: 10,
              outputTokens: 20,
              estimatedCostUsd: 0.001,
            }),
          },
        ],
        empty: false,
        size: 1,
      };
    }),
  };
}

const mockDoc = (id = "doc-1") => ({
  id,
  get: vi.fn(async () => ({
    exists: true,
    id,
    data: () => ({ code: "TEST1", partnerApprovalStatus: "approved", issuedReferralCode: "TEST1", createdAt: new Date() }),
  })),
  set: vi.fn(async () => {}),
  create: vi.fn(async () => {}),
  update: vi.fn(async () => {}),
  delete: vi.fn(async () => {}),
});

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn((col: string) => ({
      ...makeQuery(col),
      doc: vi.fn((id?: string) => mockDoc(id || "doc-new")),
      add: vi.fn(async () => mockDoc("doc-added")),
    })),
    batch: vi.fn(() => ({
      set: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
      commit: vi.fn(async () => {}),
    })),
    runTransaction: vi.fn(async (fn: any) => fn({
      get: vi.fn(async () => ({ exists: true, data: () => ({ partnerApprovalStatus: "pending", source: "partner_application", createdAt: new Date() }) })),
      set: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    })),
  },
}));

vi.mock("./db/admin.users.js", () => ({ upsertUser: vi.fn(async () => {}) }));
vi.mock("./db/agentDailyStats.js", () => ({
  getTodayCallCounts: vi.fn(async () => new Map()),
  getMonthlyWonRevenue: vi.fn(async () => new Map()),
}));

import { listReferralUsages, listReferralCodes, createReferralCode, clearReferralCache } from "./db/partnerReferrals.js";
import { listMediaAssets, createMediaAsset, clearMediaCache } from "./db/catalogMediaAndTags.js";
import { summarizeLlmUsage } from "./db/llmUsage.js";
import { getRecentCspViolationCount } from "./db/cspReports.js";
import { listStaffUsers, clearStaffUsersCache } from "./db/partnerLeads.js";
import { listOnDutyAgents, setAgentWorkStatus, clearAttendanceCache } from "./db/attendance.js";
import { listOrganizationUnits, createOrganizationUnit } from "./db/business.org.js";

describe("READ2 limits & memory caching tests", () => {
  beforeEach(() => {
    queryLog.length = 0;
    getCalls.count = 0;
    clearReferralCache();
    clearMediaCache();
    clearStaffUsersCache();
    clearAttendanceCache();
    (listOrganizationUnits as any).clearCache?.();
  });

  it("각 조회가 limit을 건다 (인자 단언)", async () => {
    await listReferralUsages();
    expect(queryLog.at(-1)?.limit).toBe(2000);

    await listReferralCodes();
    expect(queryLog.at(-1)?.limit).toBe(2000);

    await listMediaAssets();
    expect(queryLog.at(-1)?.limit).toBe(1000);

    await summarizeLlmUsage();
    expect(queryLog.at(-1)?.limit).toBe(5000);

    await getRecentCspViolationCount(24);
    expect(queryLog.at(-1)?.limit).toBe(500);

    await listStaffUsers();
    expect(queryLog.at(-1)?.limit).toBe(1000);

    await listOnDutyAgents();
    expect(queryLog.at(-1)?.limit).toBe(1000);
  });

  it("같은 인자 60초 안 2번 → get 1회 (캐시 적중)", async () => {
    // 1. referralUsages
    const c1 = getCalls.count;
    await listReferralUsages("REF1");
    expect(getCalls.count).toBe(c1 + 1);
    await listReferralUsages("REF1");
    expect(getCalls.count).toBe(c1 + 1);

    // 2. referralCodes
    const c2 = getCalls.count;
    await listReferralCodes(["b1"]);
    expect(getCalls.count).toBe(c2 + 1);
    await listReferralCodes(["b1"]);
    expect(getCalls.count).toBe(c2 + 1);

    // 3. mediaAssets
    const c3 = getCalls.count;
    await listMediaAssets("ent1");
    expect(getCalls.count).toBe(c3 + 1);
    await listMediaAssets("ent1");
    expect(getCalls.count).toBe(c3 + 1);

    // 4. staffUsers
    const c4 = getCalls.count;
    await listStaffUsers();
    expect(getCalls.count).toBe(c4 + 1);
    await listStaffUsers();
    expect(getCalls.count).toBe(c4 + 1);

    // 5. attendance
    const c5 = getCalls.count;
    await listOnDutyAgents("branch-A");
    expect(getCalls.count).toBe(c5 + 1);
    await listOnDutyAgents("branch-A");
    expect(getCalls.count).toBe(c5 + 1);

    // 6. organizationUnits (5분 캐시)
    const c6 = getCalls.count;
    await listOrganizationUnits();
    expect(getCalls.count).toBe(c6 + 1);
    await listOrganizationUnits();
    expect(getCalls.count).toBe(c6 + 1);
  });

  it("쓰기 함수 호출 뒤 → 다시 get (캐시 무효화)", async () => {
    // partnerReferrals: createReferralCode
    await listReferralCodes();
    const c1 = getCalls.count;
    await createReferralCode({ code: "NEW1", label: "라벨" });
    await listReferralCodes();
    expect(getCalls.count).toBe(c1 + 1);

    // catalogMediaAndTags: createMediaAsset
    await listMediaAssets();
    const c2 = getCalls.count;
    await createMediaAsset({ assetType: "product", fileKey: "k", url: "u" } as any);
    await listMediaAssets();
    expect(getCalls.count).toBe(c2 + 1);

    // attendance: setAgentWorkStatus
    await listOnDutyAgents();
    await setAgentWorkStatus("open-1", "b-1", "on_duty");
    const c3 = getCalls.count;
    await listOnDutyAgents();
    expect(getCalls.count).toBe(c3 + 1);

    // business.org: createOrganizationUnit
    await listOrganizationUnits();
    await createOrganizationUnit({ name: "강남지점", unitType: "branch", code: "GN01", active: 1 });
    const c4 = getCalls.count;
    await listOrganizationUnits();
    expect(getCalls.count).toBe(c4 + 1);
  });

  it("llmUsage 기간 미지정 → 30일 조건", async () => {
    await summarizeLlmUsage();
    const last = queryLog.at(-1);
    expect(last?.collection).toBe("llmUsages");
    expect(last?.limit).toBe(5000);
    const createdAtWhere = last?.where.find(([field, op]) => field === "createdAt" && op === ">=");
    expect(createdAtWhere).toBeDefined();
    const fromDate = createdAtWhere![2] as Date;
    const thirtyDaysAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;
    expect(Math.abs(fromDate.getTime() - thirtyDaysAgo)).toBeLessThan(10000);
  });

  it("지점 필터 조건 유지 (branchId where 그대로)", async () => {
    await listReferralCodes(["branch-101"]);
    const refQuery = queryLog.find((q) => q.collection === "referralCodes");
    expect(refQuery).toBeDefined();
    expect(refQuery?.where).toEqual(expect.arrayContaining([["branchId", "in", ["branch-101"]]]));
    expect(refQuery?.limit).toBe(2000);

    queryLog.length = 0;
    await listOnDutyAgents("branch-202");
    const attQuery = queryLog.find((q) => q.collection === "users");
    expect(attQuery).toBeDefined();
    expect(attQuery?.where).toEqual(expect.arrayContaining([["branchId", "==", "branch-202"]]));
    expect(attQuery?.limit).toBe(1000);
  });
});
