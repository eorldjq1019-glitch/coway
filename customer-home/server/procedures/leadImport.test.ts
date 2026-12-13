import { describe, it, expect, vi, beforeEach } from "vitest";
import { computePhoneHash, decryptLeadField } from "../db/leadCrypto.js";

const s = vi.hoisted(() => ({
  existingHashes: new Set<string>(),
  importDocs: new Map<string, Record<string, unknown>>(),
  created: [] as Array<{ path: string; data: any }>,
  commits: 0,
  inQueries: [] as string[][],
  audit: vi.fn(),
}));

vi.mock("../_core/firestore.js", () => {
  const importRef = (id: string) => ({
    get: async () => ({ exists: s.importDocs.has(id), data: () => s.importDocs.get(id) }),
    create: async (d: Record<string, unknown>) => { s.importDocs.set(id, d); },
    set: async (d: Record<string, unknown>) => { s.importDocs.set(id, { ...(s.importDocs.get(id) ?? {}), ...d }); },
  });
  return {
    firestore: {
      collection: (name: string) => ({
        doc: (id: string) => importRef(id),
        where: (_f: string, _op: string, vals: string[]) => ({
          limit: () => ({
            get: async () => {
              s.inQueries.push(vals);
              return { docs: vals.filter((v) => s.existingHashes.has(v)).map((v) => ({ data: () => ({ phoneHash: v }) })) };
            },
          }),
        }),
        name,
      }),
      batch: () => ({
        create: (ref: { path: string }, data: any) => s.created.push({ path: ref.path, data }),
        commit: async () => { s.commits++; },
      }),
    },
  };
});
vi.mock("../db/collections.js", () => ({
  consultationDoc: (id: string) => ({ path: `consultationRequests/${id}` }),
  activitiesOf: (id: string) => ({ doc: (sub: string) => ({ path: `consultationRequests/${id}/activities/${sub}` }) }),
}));
vi.mock("../db.js", () => ({ createAuditLog: (...a: any[]) => s.audit(...a) }));
vi.mock("../db/slaConfig.js", () => ({ getSlaMinutes: async () => 240 }));
vi.mock("../db/business.org.js", () => ({
  getOrganizationUnitFresh: async (id: string) => (id === "branch-ok" ? { id, active: 1, unitType: "branch" } : null),
}));
vi.mock("../db/roleMenuPerms.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../db/roleMenuPerms.js")>();
  const { defaultGrants } = await import("../../shared/roleMenuPerms.js");
  return { ...actual, getRoleMenuGrants: async () => ({ grants: defaultGrants(), version: 0, degraded: false }) };
});

import { router } from "../_core/trpc.js";
import { previewLeadImport, commitLeadImport } from "./leadImport.js";

const caller = (user: Record<string, unknown>) => router({ previewLeadImport, commitLeadImport }).createCaller({ user, req: { ip: "127.0.0.1", headers: {} } } as any);
const manager = { openId: "mgr-1", name: "장팀장", email: "m@test", role: "manager", branchId: "branch-a" };
const rows = [
  { rowNo: 2, name: "홍길동", phone: "01012345678", note: "정수기 문의", receivedAt: "2026-12-01T01:00:00.000Z", campaign: "12월 정수기" },
  { rowNo: 3, name: "김테스트", phone: "01099998888" },
];
const REQ = "11111111-1111-4111-8111-111111111111";

describe("leadImport procedures", () => {
  beforeEach(() => {
    s.existingHashes.clear(); s.importDocs.clear(); s.created.length = 0; s.inQueries.length = 0; s.commits = 0; s.audit.mockReset();
  });

  it("preview marks rows whose phone already exists and writes nothing", async () => {
    s.existingHashes.add(computePhoneHash("01099998888"));
    const res = await caller(manager).previewLeadImport({ source: "meta_sheet", rows });
    expect(res).toEqual({ total: 2, newCount: 1, existingRowNos: [3] });
    expect(s.created).toHaveLength(0);
  });

  it("commit writes encrypted, unassigned leads in the manager's branch with the sheet source and skips existing phones", async () => {
    s.existingHashes.add(computePhoneHash("01099998888"));
    const res = await caller(manager).commitLeadImport({ source: "kakao_sheet", rows, requestId: REQ, branchId: "ignored-for-manager" });
    expect(res).toMatchObject({ success: true, total: 2, created: 1, skippedExisting: 1, skippedRowNos: [3] });
    const lead = s.created.find((c) => !c.path.includes("/activities/"))?.data;
    expect(lead.name.startsWith("enc:v1:")).toBe(true);
    expect(decryptLeadField(lead.phone)).toBe("01012345678");
    expect(lead.phoneHash).toBe(computePhoneHash("01012345678"));
    expect(lead).toMatchObject({ source: "kakao_sheet", branchId: "branch-a", assigneeId: null, leadStage: "new", origin: "sheet_import", importBatchId: REQ, sheetRowNo: 2 });
    const activity = s.created.find((c) => c.path.endsWith("/activities/created"))?.data;
    expect(activity.note).toContain("카톡 상담");
    expect(activity.note).toContain("정수기 문의");
    expect(s.audit).toHaveBeenCalledTimes(1);
    const audit = s.audit.mock.calls[0]?.[0];
    expect(audit.action).toBe("consultation.sheet_import");
    expect(JSON.stringify(audit.afterJson)).not.toContain("01012345678");
    expect(JSON.stringify(audit.afterJson)).not.toContain("홍길동");
    expect(s.importDocs.get(REQ)?.status).toBe("done");
  });

  it("a retry with the same requestId returns the stored result without writing again", async () => {
    await caller(manager).commitLeadImport({ source: "meta_sheet", rows, requestId: REQ });
    const writes = s.created.length;
    const again = await caller(manager).commitLeadImport({ source: "meta_sheet", rows, requestId: REQ });
    expect(again).toMatchObject({ duplicate: true, created: 2 });
    expect(s.created.length).toBe(writes);
  });

  it("rejects a requestId that another account already used", async () => {
    await caller(manager).commitLeadImport({ source: "meta_sheet", rows, requestId: REQ });
    await expect(caller({ ...manager, openId: "mgr-2" }).commitLeadImport({ source: "meta_sheet", rows, requestId: REQ })).rejects.toThrow(/CONFLICT/);
  });

  it("agents cannot import, and a manager without a branch is refused", async () => {
    await expect(caller({ ...manager, role: "agent" }).previewLeadImport({ source: "meta_sheet", rows })).rejects.toThrow();
    await expect(caller({ ...manager, branchId: null }).commitLeadImport({ source: "meta_sheet", rows, requestId: REQ })).rejects.toThrow(/소속 지점/);
  });

  it("president may pick a branch or HQ, and an unknown branch is refused", async () => {
    const president = { ...manager, role: "president", branchId: null };
    await caller(president).commitLeadImport({ source: "meta_sheet", rows, requestId: REQ, branchId: "branch-ok" });
    expect(s.created.find((c) => !c.path.includes("/activities/"))?.data.branchId).toBe("branch-ok");
    await expect(caller(president).commitLeadImport({ source: "meta_sheet", rows, requestId: "22222222-2222-4222-8222-222222222222", branchId: "nope" })).rejects.toThrow(/지점/);
  });

  it("rejects malformed phones, unknown sources and more than 500 rows", async () => {
    await expect(caller(manager).previewLeadImport({ source: "meta_sheet", rows: [{ rowNo: 2, name: "x", phone: "12-34" }] })).rejects.toThrow();
    await expect(caller(manager).previewLeadImport({ source: "naver" as any, rows })).rejects.toThrow();
    const many = Array.from({ length: 501 }, (_, i) => ({ rowNo: i + 2, name: "n", phone: `010${String(10000000 + i)}` }));
    await expect(caller(manager).previewLeadImport({ source: "meta_sheet", rows: many })).rejects.toThrow();
  });

  it("checks existing phones in chunks of 30", async () => {
    const big = Array.from({ length: 65 }, (_, i) => ({ rowNo: i + 2, name: "n", phone: `010${String(20000000 + i)}` }));
    await caller(manager).previewLeadImport({ source: "meta_sheet", rows: big });
    expect(s.inQueries.map((q) => q.length)).toEqual([30, 30, 5]);
  });
});
