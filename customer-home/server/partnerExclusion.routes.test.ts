import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { computePhoneHash } from "./db/leadCrypto.js";
import { computeMetricsFromDocs } from "./db/metrics.js";

let mockDb: Record<string, any> = {};
const updateCalls: Record<string, any[]> = {};

const createMockQuery = (docs: any[]) => {
  const q: any = {
    _docs: docs,
    where: vi.fn((field: string, op: string, val: any) => {
      const filtered = q._docs.filter((d: any) => {
        const data = typeof d.data === "function" ? d.data() : d;
        if (op === "==") return data[field] === val;
        if (op === "in" && Array.isArray(val)) return val.includes(data[field]) || (field === "source" && val.includes("partner") && Boolean(data.partnerApprovalStatus));
        if (op === ">") {
          const t = data[field]?.toDate ? data[field].toDate() : new Date(data[field] || 0);
          const v = val?.toDate ? val.toDate() : new Date(val || 0);
          return t > v;
        }
        return true;
      });
      return createMockQuery(filtered);
    }),
    orderBy: vi.fn((field: string, dir: string = "desc") => {
      const sorted = [...q._docs].sort((a: any, b: any) => {
        const da = typeof a.data === "function" ? a.data() : a, db = typeof b.data === "function" ? b.data() : b;
        const ta = da[field]?.toDate ? da[field].toDate().getTime() : new Date(da[field] || 0).getTime();
        const tb = db[field]?.toDate ? db[field].toDate().getTime() : new Date(db[field] || 0).getTime();
        return dir === "desc" ? tb - ta : ta - tb;
      });
      return createMockQuery(sorted);
    }),
    limit: vi.fn(() => q),
    get: vi.fn(async () => ({ docs: q._docs, size: q._docs.length, empty: q._docs.length === 0 })),
    count: vi.fn(() => ({ get: vi.fn(async () => ({ data: () => ({ count: q._docs.length }) })) })),
  };
  return q;
};

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn((name: string) => {
      if (name === "consultationRequests" || name === "consultations") {
        const docs = Object.entries(mockDb).map(([id, data]) => ({ id, exists: true, data: () => data, ...data }));
        return {
          ...createMockQuery(docs),
          doc: vi.fn((id: string) => ({
            id,
            get: async () => ({ exists: Boolean(mockDb[id]), id, data: () => mockDb[id] }),
            update: vi.fn(async (patch: any) => {
              if (!updateCalls[id]) updateCalls[id] = [];
              updateCalls[id].push(patch);
              if (mockDb[id]) Object.assign(mockDb[id], patch);
            }),
          })),
        };
      }
      return { ...createMockQuery([]), doc: vi.fn(() => ({ get: async () => ({ exists: false }), update: vi.fn() })), add: vi.fn(async () => ({ id: "act-1" })) };
    }),
    runTransaction: vi.fn(), batch: vi.fn(),
  },
}));

vi.mock("./db.js", () => ({
  createAuditLog: vi.fn().mockResolvedValue("audit-1"),
  createConsultationActivity: vi.fn().mockResolvedValue({ id: "act-1" }),
  getUserByOpenId: vi.fn().mockResolvedValue({ openId: "mgr-1", role: "manager", branchId: "gangnam" }),
  getConsultationRequestByPortalToken: vi.fn(),
  touchConsultationPortal: vi.fn(), updateConsultationRequest: vi.fn(),
}));

vi.mock("./rateLimit.js", () => ({ assertRateLimit: vi.fn().mockResolvedValue(undefined) }));
vi.mock("./db/portalEvents.js", () => ({ recordPortalEvent: vi.fn() }));
vi.mock("./firebaseToken.js", () => ({ getBearerToken: vi.fn(), verifyFirebaseIdToken: vi.fn() }));
vi.mock("./db/consultationLockFlag.js", () => ({ isConsultationLockEnabled: vi.fn().mockResolvedValue(true) }));

import { leadInboxRouter } from "./routers/leadInbox.js";
import { leadSearchRouter } from "./routers/leadSearch.js";
import { consultationPortalRouter } from "./routers/consultationPortal.js";

const makeLead = (id: string, name: string, phone: string, extra: any = {}) => ({
  id, name, phone, phoneHash: computePhoneHash(phone.replace(/[^0-9]/g, "")),
  leadStage: "new", branchId: "gangnam",
  createdAt: new Date("2026-10-19T09:00:00Z"), updatedAt: new Date("2026-10-19T09:00:00Z"),
  ...extra,
});

describe("PSEP1a: partnerExclusion routes integration tests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Object.keys(updateCalls).forEach((k) => delete updateCalls[k]);
    mockDb = {
      "cust-1": makeLead("cust-1", "홍길동", "010-1111-2222", { source: "home_form" }),
      "cust-2": makeLead("cust-2", "이순신", "010-3333-4444", { source: "promo", updatedAt: new Date("2026-10-19T09:30:00Z") }),
      "part-1": makeLead("part-1", "파트너갑", "010-5555-6666", { source: "partner_application", updatedAt: new Date("2026-10-19T10:00:00Z") }),
      "part-2": makeLead("part-2", "파트너을", "010-7777-8888", { partnerApprovalStatus: "pending", updatedAt: new Date("2026-10-19T10:30:00Z") }),
    };
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  const agentCtx = { user: { openId: "mgr-1", role: "manager", branchId: "gangnam" } } as any;

  it("① leadInbox.list(source 없음) 고객 2건만", async () => {
    const caller = leadInboxRouter.createCaller(agentCtx);
    const res = await caller.list({});
    expect(res.items).toHaveLength(2);
    const ids = res.items.map((i: any) => i.id);
    expect(ids).toContain("cust-1");
    expect(ids).toContain("cust-2");
    expect(ids).not.toContain("part-1");
    expect(ids).not.toContain("part-2");
  });

  it("② leadInbox.list(source:'partner') 파트너 2건만", async () => {
    const caller = leadInboxRouter.createCaller(agentCtx);
    const res = await caller.list({ source: "partner" });
    expect(res.items).toHaveLength(2);
    const ids = res.items.map((i: any) => i.id);
    expect(ids).toContain("part-1");
    expect(ids).toContain("part-2");
    expect(ids).not.toContain("cust-1");
    expect(ids).not.toContain("cust-2");
  });

  it("③ searchLeads 가 파트너 이름으로 0건", async () => {
    const caller = leadSearchRouter.createCaller(agentCtx);
    const res = await caller.searchLeads({ q: "파트너" });
    expect(res.items).toHaveLength(0);

    const custRes = await caller.searchLeads({ q: "홍길동" });
    expect(custRes.items).toHaveLength(1);
    expect(custRes.items[0].id).toBe("cust-1");
  });

  it("④ latestChange 가 파트너 문서만 바뀐 경우 변화 없음", async () => {
    const caller = leadInboxRouter.createCaller(agentCtx);
    const res1 = await caller.latestChange({ scope: "branch" });
    expect(res1.latestUpdatedAt).toBe("2026-10-19T09:30:00.000Z");

    mockDb["part-1"].updatedAt = new Date("2026-10-19T11:00:00Z");
    const res2 = await caller.latestChange({ scope: "branch" });
    expect(res2.latestUpdatedAt).toBe(res1.latestUpdatedAt);
  });

  it("⑤ metrics 오늘 신규 2(파트너 미포함)", () => {
    const fixedNow = new Date("2026-10-19T15:00:00+09:00");
    const docs = Object.values(mockDb);
    const metrics = computeMetricsFromDocs(docs, [], fixedNow);
    expect(metrics.todayNewLeads).toBe(2);
  });

  it("⑥ reissueLink 파트너 문서 → 거부이고 토큰 쓰기 0회", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-10-20T00:00:00Z"));
    const portalCaller = consultationPortalRouter.createCaller({ req: { ip: "127.0.0.1" } } as any);
    await expect(portalCaller.reissueLink({ phone: "010-5555-6666" })).rejects.toThrow(
      "세컨드잡 지원서는 고객 상담 링크를 만들 수 없습니다"
    );
    expect(updateCalls["part-1"] ?? []).toHaveLength(0);
  });
});
