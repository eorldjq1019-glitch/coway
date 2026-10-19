import { describe, it, expect, vi, beforeEach } from "vitest";
import { computePhoneHash } from "./db/leadCrypto.js";
import { computeMetricsFromDocs } from "./db/metrics.js";

let mockDb: Record<string, any> = {};
const mockDocUpdates: Array<{ id: string; patch: any }> = [];

const createMockQuery = (docs: any[]) => {
  const q: any = {
    _docs: docs,
    where: vi.fn((field: string, op: string, val: any) => {
      const filtered = q._docs.filter((d: any) => {
        const data = typeof d.data === "function" ? d.data() : d;
        if (op === "==") return data[field] === val;
        if (op === "in" && Array.isArray(val)) return val.includes(data[field]);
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
        const da = typeof a.data === "function" ? a.data() : a,
          db = typeof b.data === "function" ? b.data() : b;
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
              mockDocUpdates.push({ id, patch });
              if (mockDb[id]) Object.assign(mockDb[id], patch);
            }),
          })),
        };
      }
      return { ...createMockQuery([]), doc: vi.fn(() => ({ get: async () => ({ exists: false }) })) };
    }),
  },
}));

vi.mock("./db.js", () => ({
  createAuditLog: vi.fn().mockResolvedValue("audit-1"),
  createConsultationActivity: vi.fn().mockResolvedValue({ id: "act-1" }),
  getUserByOpenId: vi.fn().mockResolvedValue({ openId: "mgr-1", role: "manager", branchId: "gangnam" }),
}));

vi.mock("./rateLimit.js", () => ({ assertRateLimit: vi.fn().mockResolvedValue(undefined) }));
vi.mock("./db/consultationLockFlag.js", () => ({ isConsultationLockEnabled: vi.fn().mockResolvedValue(true) }));

import { leadInboxRouter } from "./routers/leadInbox.js";
import { leadSearchRouter } from "./routers/leadSearch.js";
import { consultationPortalRouter } from "./routers/consultationPortal.js";

const makeLead = (id: string, name: string, phone: string, extra: any = {}) => ({
  id,
  name,
  phone,
  phoneHash: computePhoneHash(phone.replace(/[^0-9]/g, "")),
  leadStage: "new",
  branchId: "gangnam",
  createdAt: new Date("2026-10-19T09:00:00+09:00"),
  updatedAt: new Date("2026-10-19T09:00:00+09:00"),
  ...extra,
});

describe("DEL1: leadJunk.hidden tests (파기·삭제 건 고객 화면 숨김)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockDocUpdates.length = 0;
    mockDb = {
      "cust-1": makeLead("cust-1", "고객정상", "010-1111-2222", { source: "home_form" }),
      "cust-purged": makeLead("cust-purged", "***", "010-****-****", { source: "home_form", status: "deleted", isPurged: true }),
      "cust-deleted": makeLead("cust-deleted", "삭제고객", "010-3333-4444", { source: "promo", status: "deleted" }),
      "part-1": makeLead("part-1", "파트너정상", "010-5555-6666", { source: "partner_application" }),
      "part-purged": makeLead("part-purged", "***", "010-****-****", { source: "partner_application", status: "deleted", isPurged: true }),
    };
  });

  const agentCtx = { user: { openId: "mgr-1", role: "manager", branchId: "gangnam" } } as any;

  it("① leadInbox.list(source 없음) 고객 1건만 반환 (파기/deleted/파트너 제외)", async () => {
    const caller = leadInboxRouter.createCaller(agentCtx);
    const res = await caller.list({});
    expect(res.items).toHaveLength(1);
    expect(res.items[0].id).toBe("cust-1");
  });

  it("② leadInbox.list(source:'partner') 파트너 1건만 반환 (파기 파트너 제외)", async () => {
    const caller = leadInboxRouter.createCaller(agentCtx);
    const res = await caller.list({ source: "partner" });
    expect(res.items).toHaveLength(1);
    expect(res.items[0].id).toBe("part-1");
  });

  it("③ searchLeads 파기 및 삭제 건 미포함 (고객 1건만 검색)", async () => {
    const caller = leadSearchRouter.createCaller(agentCtx);
    const res = await caller.searchLeads({});
    expect(res.items).toHaveLength(1);
    expect(res.items[0].id).toBe("cust-1");
  });

  it("④ metrics 오늘 신규에도 파기 및 삭제 건 없음 (1건만 집계)", () => {
    const fixedNow = new Date("2026-10-19T15:00:00+09:00");
    const docs = Object.values(mockDb);
    const metrics = computeMetricsFromDocs(docs, [], fixedNow);
    expect(metrics.todayNewLeads).toBe(1);
  });

  it("⑤ reissueLink 대상 전화의 최신 문서가 파기 건이면 그 문서로 토큰을 만들지 않음(토큰 쓰기 0회)", async () => {
    const testPhone = "010-9999-8888";
    const phoneHash = computePhoneHash("01099998888");
    mockDb["cust-purged-latest"] = {
      id: "cust-purged-latest",
      name: "***",
      phone: "010-****-****",
      phoneHash,
      isPurged: true,
      status: "deleted",
      createdAt: new Date("2026-10-19T14:00:00+09:00"),
    };

    const portalCaller = consultationPortalRouter.createCaller({ req: { ip: "127.0.0.1" } } as any);
    const res = await portalCaller.reissueLink({ phone: testPhone });
    expect(res).toEqual({ ok: true });
    const tokenUpdates = mockDocUpdates.filter((u) => u.patch?.newPortalToken || u.patch?.newPortalTokenHash);
    expect(tokenUpdates).toHaveLength(0);
  });
});
