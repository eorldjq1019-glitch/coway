import { describe, expect, it, vi, beforeEach } from "vitest";
import { Timestamp } from "firebase-admin/firestore";
import { marketingConsentsRouter } from "./routers/marketingConsents.js";
import { resetRateLimitForTests } from "./rateLimit.js";

let docs: any[] = [];
let staged: Array<() => void> = [];
let failAudit = false;
const startAfterCalls: unknown[][] = [];
const orderByCalls: Array<[unknown, string]> = [];
const mockCreateAuditLog = vi.hoisted(() => vi.fn(async () => "audit-1"));

vi.mock("./db.js", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  createAuditLog: mockCreateAuditLog,
}));

const keyOf = (d: any): [number, number | string, string] => {
  const v = d.marketingConsentAt;
  if (typeof v === "string") return [1, v, d.id];
  return [0, (v.toDate ? v.toDate() : v).getTime(), d.id];
};
const cmp = (a: ReturnType<typeof keyOf>, b: ReturnType<typeof keyOf>) =>
  a[0] - b[0] || (a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0) || (a[2] < b[2] ? -1 : a[2] > b[2] ? 1 : 0);
const valKey = (v: any, id: string): ReturnType<typeof keyOf> =>
  typeof v === "string" ? [1, v, id] : [0, v.toDate().getTime(), id];

vi.mock("./_core/firestore.js", () => {
  function makeQuery() {
    let dir = "desc";
    let after: any = null;
    let lim = 1000;
    const q: any = {
      where: vi.fn(() => q),
      orderBy: vi.fn((f: unknown, d = "asc") => { orderByCalls.push([f, d]); if (typeof f === "string") dir = d; return q; }),
      startAfter: vi.fn((...a: unknown[]) => { startAfterCalls.push(a); after = a; return q; }),
      limit: vi.fn((n: number) => { lim = n; return q; }),
      get: vi.fn(async () => {
        let rows = docs.filter((d) => d.marketingConsentAt != null).sort((a, b) => cmp(keyOf(a), keyOf(b)));
        if (dir === "desc") rows.reverse();
        if (after) {
          const ak = valKey(after[0], after[1]);
          rows = rows.filter((d) => (dir === "desc" ? cmp(keyOf(d), ak) < 0 : cmp(keyOf(d), ak) > 0));
        }
        return { docs: rows.slice(0, lim).map((d) => ({ id: d.id, data: () => d })) };
      }),
    };
    return q;
  }
  return {
    firestore: {
      collection: vi.fn((name: string) => {
        if (name === "auditLogs") return { doc: vi.fn((id?: string) => ({ id: id ?? "audit-pre" })) };
        return Object.assign(makeQuery(), {
          doc: vi.fn((id: string) => ({
            id,
            get: vi.fn(async () => {
              const t = docs.find((d) => d.id === id);
              return { exists: Boolean(t), id, data: () => t };
            }),
          })),
        });
      }),
      runTransaction: vi.fn(async (fn: any) => {
        staged = [];
        const tx = {
          update: (ref: any, patch: any) => { staged.push(() => Object.assign(docs.find((d) => d.id === ref.id), patch)); },
          create: (_r: any, data: any) => { if (failAudit) throw new Error("audit fail"); staged.push(() => void data); },
        };
        const r = await fn(tx);
        staged.forEach((s) => s());
        return r;
      }),
    },
  };
});

const T0 = Date.parse("2026-09-01T00:00:00Z");
const mk = (id: string, ms: number, extra: Record<string, unknown> = {}) => ({
  id, name: "홍길동", phone: "010-1234-5678", source: "customer",
  marketingConsentAt: Timestamp.fromDate(new Date(ms)), ...extra,
});
const pres = () => marketingConsentsRouter.createCaller({ user: { openId: "p1", role: "president", email: "c@t.test" } } as any);

async function allPages(limit: number, extra: Record<string, unknown> = {}) {
  const ids: string[] = [];
  let cursor: any = null;
  for (let i = 0; i < 50; i++) {
    const r: any = await pres().list({ limit, cursor, ...extra });
    ids.push(...r.items.map((x: any) => x.id));
    if (!r.hasMore) return { ids, last: r };
    cursor = r.nextCursor;
  }
  throw new Error("no end");
}

describe("PL-B2c1: marketingConsents 목록 커서·CSV 상한", () => {
  beforeEach(() => {
    docs = [];
    failAudit = false;
    startAfterCalls.length = 0;
    orderByCalls.length = 0;
    mockCreateAuditLog.mockClear();
    resetRateLimitForTests();
  });

  it("첫 페이지 nextCursor 로 두 번째 호출이 startAfter(복원값, id) 로 이어진다", async () => {
    docs = [mk("a", T0 + 3000), mk("b", T0 + 2000), mk("c", T0 + 1000)];
    const r1 = await pres().list({ limit: 2 });
    expect(r1.items.map((i) => i.id)).toEqual(["a", "b"]);
    expect(r1.nextCursor).toEqual({ kind: "ts", v: new Date(T0 + 2000).toISOString(), id: "b" });
    const r2 = await pres().list({ limit: 2, cursor: r1.nextCursor });
    expect(r2.items.map((i) => i.id)).toEqual(["c"]);
    expect(r2.hasMore).toBe(false);
    expect(startAfterCalls[0][1]).toBe("b");
    expect((startAfterCalls[0][0] as Timestamp).toMillis()).toBe(T0 + 2000);
  });

  it("200건 모두 통과·limit 100 → 두 페이지 합이 정확히 200건", async () => {
    docs = Array.from({ length: 200 }, (_, i) => mk(`d${String(i).padStart(3, "0")}`, T0 + i * 1000));
    const { ids } = await allPages(100);
    expect(ids).toHaveLength(200);
    expect(new Set(ids).size).toBe(200);
  });

  it("같은 시각 문서가 페이지 경계에 걸려도 중복·누락이 없다", async () => {
    docs = ["a", "b", "c", "d", "e"].map((id) => mk(id, T0));
    const { ids } = await allPages(2);
    expect([...ids].sort()).toEqual(["a", "b", "c", "d", "e"]);
  });

  it("문자열 저장 문서가 경계에 걸리면 kind str 커서로 이어진다", async () => {
    docs = [mk("t1", T0 + 2000), mk("s1", 0, { marketingConsentAt: "2026-09-01T10:00:00Z" }), mk("s2", 0, { marketingConsentAt: "2026-08-01T10:00:00Z" })];
    const r1 = await pres().list({ limit: 2 });
    expect(r1.nextCursor?.kind).toBe("str");
    const { ids } = await allPages(2);
    expect([...ids].sort()).toEqual(["s1", "s2", "t1"]);
    expect(startAfterCalls.some((c) => typeof c[0] === "string")).toBe(true);
  });

  it("철회 문서만 200건 연속이어도 다음 라운드로 넘어간다", async () => {
    docs = [
      ...Array.from({ length: 200 }, (_, i) => mk(`o${i}`, T0 + 10_000_000 + i, { marketingOptOutAt: new Date() })),
      mk("ok", T0),
    ];
    const r = await pres().list({ limit: 10 });
    expect(r.items.map((i) => i.id)).toEqual(["ok"]);
    expect(r.hasMore).toBe(false);
    expect(startAfterCalls).toHaveLength(1);
  });

  it("통과분이 없는 채 5라운드가 끝나면 멈추고 hasMore true", async () => {
    docs = Array.from({ length: 1100 }, (_, i) => mk(`o${String(i).padStart(4, "0")}`, T0 + i, { marketingOptOutAt: new Date() }));
    const r = await pres().list({ limit: 10 });
    expect(r.items).toHaveLength(0);
    expect(r.hasMore).toBe(true);
    expect(r.nextCursor).not.toBeNull();
    expect(startAfterCalls).toHaveLength(4);
  });

  it("needsRenewal 이면 asc 쿼리이고 응답도 오래된 순이다", async () => {
    docs = [mk("old", Date.parse("2020-01-01T00:00:00Z")), mk("older", Date.parse("2019-01-01T00:00:00Z")), mk("new", T0)];
    const r = await pres().list({ needsRenewal: true });
    expect(orderByCalls.find(([f]) => f === "marketingConsentAt")?.[1]).toBe("asc");
    expect(r.items.map((i) => i.id)).toEqual(["older", "old"]);
  });

  it("시각이 abc 인 문서는 표시 빈 문자열이고 목록에서 빠지지 않는다", async () => {
    docs = [mk("bad", 0, { marketingConsentAt: "abc" })];
    const r = await pres().list({});
    expect(r.items).toHaveLength(1);
    expect(r.items[0].marketingConsentAt).toBe("");
    expect(r.items[0].needsRenewal).toBe(false);
  });

  it("kind ts 커서의 v 가 ISO 가 아니면 BAD_REQUEST", async () => {
    await expect(pres().list({ cursor: { kind: "ts", v: "abc", id: "x" } })).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });

  it("CSV: 5000행 성공, 5001행은 BAD_REQUEST 이고 감사 0회", async () => {
    docs = Array.from({ length: 5000 }, (_, i) => mk(`r${i}`, T0 + i));
    const ok = await pres().exportCsv({ reason: "상한 경계 시험" });
    expect(ok.rowCount).toBe(5000);
    expect(mockCreateAuditLog).toHaveBeenCalledTimes(1);
    expect((mockCreateAuditLog.mock.calls[0] as any)[0].afterJson.scanned).toBe(5000);

    mockCreateAuditLog.mockClear();
    docs.push(mk("r5000", T0 + 5000));
    await expect(pres().exportCsv({ reason: "상한 초과 시험" })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(mockCreateAuditLog).not.toHaveBeenCalled();
  });

  it("CSV ids: 2건 → 2행, 빈 배열 → BAD_REQUEST·감사 0회", async () => {
    docs = [mk("a", T0 + 3), mk("b", T0 + 2), mk("c", T0 + 1)];
    const res = await pres().exportCsv({ reason: "선택 내보내기", ids: ["a", "c"] });
    expect(res.rowCount).toBe(2);
    mockCreateAuditLog.mockClear();
    await expect(pres().exportCsv({ reason: "빈 선택 시험", ids: [] })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(mockCreateAuditLog).not.toHaveBeenCalled();
  });

  it("optOut: marketingOptOutAt 은 Date 로 저장되고, 감사 쓰기가 실패하면 update 도 반영되지 않는다", async () => {
    docs = [mk("a", T0, { branchId: "b1" }), mk("b", T0 + 1, { branchId: "b1" })];
    await pres().optOut({ id: "a", reason: "고객 요청" });
    expect(docs[0].marketingOptOutAt).toBeInstanceOf(Date);

    failAudit = true;
    await expect(pres().optOut({ id: "b", reason: "고객 요청" })).rejects.toThrow("audit fail");
    expect(docs[1].marketingOptOutAt).toBeUndefined();
  });
});
