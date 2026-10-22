import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createInboxReplayFs } from "./inboxReplayFs.js";
import { createFakeOptimisticFsDb } from "./testkit.js";
import { runInboxReplayPortContract, type PortHarness } from "./portContract.js";
import { type ReplayRow } from "./types.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

runInboxReplayPortContract("createInboxReplayFs (가짜 db)", async () => {
  const fake = createFakeOptimisticFsDb(100_000_000);
  const { db, store } = fake;
  const port = createInboxReplayFs(db);

  const harness: PortHarness = {
    port,
    async seedRow(partial: Partial<ReplayRow> & { id: string }) {
      const rowUs = partial.receivedAtUs ?? 100_000_000;
      const recIso = new Date(Math.floor(rowUs / 1000)).toISOString();
      store.set(`dsInbox/${partial.id}`, {
        data: {
          id: partial.id, kind: partial.kind ?? "lead", targetId: partial.targetId ?? null, targetKey: partial.targetId ?? partial.id,
          receivedAt: recIso, status: partial.status ?? "pending", attempts: partial.attempts ?? 0,
          claims: partial.claims ?? 0, leaseGen: partial.leaseGen ?? 0, leaseOwner: partial.leaseOwner ?? null,
          leaseUntil: partial.leaseUntilUs ? new Date(Math.floor(partial.leaseUntilUs / 1000)).toISOString() : null,
          nextAttemptAt: partial.nextAttemptAtUs ? new Date(Math.floor(partial.nextAttemptAtUs / 1000)).toISOString() : null,
          payloadEnc: partial.payloadEnc ?? "enc", refRaw: partial.refRaw ?? null, verified: partial.verified ?? true,
        },
        version: 1,
      });
      {
        const headKey = `dsInboxHead/${partial.targetId ?? partial.id}`, cur = store.get(headKey)?.data;
        const curUs = cur?.headReceivedAt ? new Date(cur.headReceivedAt).getTime() * 1000 : Infinity;
        if (!cur || rowUs < curUs || (rowUs === curUs && partial.id.localeCompare(cur.headId) < 0)) {
          store.set(headKey, { data: { headId: partial.id, headReceivedAt: recIso, headStatus: partial.status ?? "pending", openCount: (cur?.openCount ?? 0) + 1 }, version: 1 });
        }
      }
    },
    advanceTimeUs(us: number) { fake.advance(us); },
    async getAuditCount() {
      let count = 0; for (const k of store.keys()) if (k.startsWith("dsInboxAudit/")) count++; return count;
    },
    async getLastAudit() {
      const audits: any[] = []; for (const [k, v] of store.entries()) if (k.startsWith("dsInboxAudit/")) audits.push(v.data);
      return audits[audits.length - 1];
    },
  };
  return harness;
});

describe("ds.replay.inboxFs (단위) — tx-ledger 및 WORM 소스 검증", () => {
  it("동시 claim: 1명만 claimed, 나머지 lost", async () => {
    const { db, store } = createFakeOptimisticFsDb(100_000_000);
    store.set("dsInbox/race-1", { data: { id: "race-1", kind: "lead", targetKey: "race-1", status: "pending", claims: 0, leaseGen: 0 }, version: 1 });
    const port = createInboxReplayFs(db);
    const [r1, r2] = await Promise.all([
      port.claim({ id: "race-1", owner: "w1", leaseMs: 30000, targetId: "race-1" }), port.claim({ id: "race-1", owner: "w2", leaseMs: 30000, targetId: "race-1" }),
    ]);
    expect([r1, r2].filter((r) => r.kind === "claimed").length).toBe(1);
    expect([r1, r2].filter((r) => r.kind === "lost").length).toBe(1);
  });

  it("complete: status 및 outcome 전이 원자성", async () => {
    const { db, store } = createFakeOptimisticFsDb(100_000_000);
    store.set("dsInbox/comp-1", { data: { id: "comp-1", kind: "lead", targetKey: "comp-1", status: "processing", leaseOwner: "w1", leaseGen: 1, claims: 1 }, version: 1 });
    const port = createInboxReplayFs(db);
    const ok = await port.complete({ id: "comp-1", owner: "w1", gen: 1, outcome: { status: "done" } });
    expect(ok).toBe(true);
    expect(store.get("dsInbox/comp-1")?.data.status).toBe("done");
  });

  it("heartbeat: 소유자·세대 일치 시 lease 연장", async () => {
    const { db, store } = createFakeOptimisticFsDb(100_000_000);
    store.set("dsInbox/hb-1", { data: { id: "hb-1", kind: "lead", status: "processing", leaseOwner: "w1", leaseGen: 1 }, version: 1 });
    const port = createInboxReplayFs(db);
    expect(await port.heartbeat({ id: "hb-1", owner: "w1", gen: 1, leaseMs: 60000 })).toBe(true);
    expect(await port.heartbeat({ id: "hb-1", owner: "w1", gen: 0, leaseMs: 60000 })).toBe(false);
  });

  it("resolve: 차단 행 해제 및 감사 문서 원자 기록", async () => {
    const { db, store } = createFakeOptimisticFsDb(100_000_000);
    store.set("dsInbox/res-1", { data: { id: "res-1", kind: "lead", status: "conflict", targetId: "T1", targetKey: "T1",claims: 0, leaseGen: 0 }, version: 1 });
    store.set("dsInbox/res-2", { data: { id: "res-2", kind: "lead", status: "blocked_by_prior", targetId: "T1", targetKey: "T1",claims: 0, leaseGen: 0 }, version: 1 });
    const port = createInboxReplayFs(db);
    const res = await port.resolve({ id: "res-1", resolution: "resolved", actor: "admin-1" });
    expect(res.released).toEqual(["res-2"]);
    expect(store.get("dsInbox/res-1")?.data.status).toBe("resolved");
    expect(store.get("dsInbox/res-2")?.data.status).toBe("pending");
  });

  it("감사 create 실패 시: 행 상태 및 풀려야 할 행 모두 롤백", async () => {
    const fake = createFakeOptimisticFsDb(100_000_000);
    fake.store.set("dsInbox/fail-1", { data: { id: "fail-1", kind: "lead", status: "conflict", targetId: "T2", targetKey: "T2",claims: 0, leaseGen: 0 }, version: 1 });
    fake.store.set("dsInbox/fail-2", { data: { id: "fail-2", kind: "lead", status: "blocked_by_prior", targetId: "T2", targetKey: "T2",claims: 0, leaseGen: 0 }, version: 1 });
    fake.failAuditCreate = true;
    const port = createInboxReplayFs(fake.db);
    await expect(port.resolve({ id: "fail-1", resolution: "resolved", actor: "admin-err" })).rejects.toThrow("INJECTED_AUDIT_CREATE_FAILURE");
    expect(fake.store.get("dsInbox/fail-1")?.data.status).toBe("conflict");
    expect(fake.store.get("dsInbox/fail-2")?.data.status).toBe("blocked_by_prior");
  });

  it("소스 검사 시험: inboxReplayFs 소스에 dsInboxAudit 의 update/set/delete 호출이 없음", () => {
    const src = fs.readFileSync(path.join(__dirname, "inboxReplayFs.ts"), "utf-8");
    for (const f of [/dsInboxAudit[^;]*\.(update|set|delete)/, /\.update\([^)]*dsInboxAudit/, /\.set\([^)]*dsInboxAudit/, /\.delete\([^)]*dsInboxAudit/]) {
      expect(src).not.toMatch(f);
    }
  });

  it("후보 조회 정렬: id 작은 신규 50건 + id z 인 최선행 1건 -> 최선행이 이번 사이클 후보에 포함", async () => {
    const { db, store } = createFakeOptimisticFsDb(100_000_000);
    const port = createInboxReplayFs(db);
    store.set("dsInbox/z", { data: { id: "z", kind: "lead", targetKey: "z", status: "pending", nextAttemptAt: null, receivedAt: new Date(1000).toISOString() }, version: 1 });
    for (let i = 0; i < 50; i++) {
      const id = "a" + String(i).padStart(2, "0");
      store.set(`dsInbox/${id}`, { data: { id, kind: "lead", targetKey: id, status: "pending", nextAttemptAt: null, receivedAt: new Date(2000 + i).toISOString() }, version: 1 });
    }
    const list = await port.listReplayable({ limit: 50 });
    expect(list.length).toBe(50);
    expect(list[0].id).toBe("z");
  });

  it("선행 건 판정: 같은 대상 501건(앞쪽 1건 conflict) -> 후속 claim 거부", async () => {
    const { db, store } = createFakeOptimisticFsDb(100_000_000);
    const port = createInboxReplayFs(db), target = "T-501";
    store.set(`dsInboxHead/${target}`, { data: { headId: "c-0", headReceivedAt: new Date(1000).toISOString(), headStatus: "conflict", openCount: 501 }, version: 1 });
    store.set("dsInbox/c-0", { data: { id: "c-0", kind: "lead", targetId: target, targetKey: target,status: "conflict", claims: 0, leaseGen: 0, receivedAt: new Date(1000).toISOString() }, version: 1 });
    for (let i = 1; i <= 500; i++) {
      store.set(`dsInbox/c-${i}`, { data: { id: `c-${i}`, kind: "lead", targetId: target, targetKey: target,status: "pending", claims: 0, leaseGen: 0, receivedAt: new Date(2000 + i).toISOString() }, version: 1 });
    }
    const res = await port.claim({ id: "c-500", owner: "w", leaseMs: 30000, targetId: target });
    expect(res.kind).toBe("prior_blocking");
    expect(store.get("dsInbox/c-500")?.data.status).toBe("blocked_by_prior");
  });

  it("resolve 상한: 차단 451건 -> 전부 재개, 감사 기록 수 = 트랜잭션 수", async () => {
    const { db, store } = createFakeOptimisticFsDb(100_000_000);
    const port = createInboxReplayFs(db), target = "T-451";
    store.set("dsInbox/blk-head", { data: { id: "blk-head", kind: "lead", targetId: target, targetKey: target,status: "conflict", claims: 0, leaseGen: 0, receivedAt: new Date(1000).toISOString() }, version: 1 });
    store.set(`dsInboxHead/${target}`, { data: { headId: "blk-head", headReceivedAt: new Date(1000).toISOString(), headStatus: "conflict", openCount: 452 }, version: 1 });
    for (let i = 1; i <= 451; i++) {
      store.set(`dsInbox/blk-${i}`, { data: { id: `blk-${i}`, kind: "lead", targetId: target, targetKey: target,status: "blocked_by_prior", claims: 0, leaseGen: 0, receivedAt: new Date(2000 + i).toISOString() }, version: 1 });
    }
    const res = await port.resolve({ id: "blk-head", resolution: "resolved", actor: "admin-tester" });
    expect(res.released.length).toBe(451);
    for (let i = 1; i <= 451; i++) expect(store.get(`dsInbox/blk-${i}`)?.data.status).toBe("pending");
    let auditCount = 0; for (const k of store.keys()) if (k.startsWith("dsInboxAudit/")) auditCount++;
    expect(auditCount).toBe(2);
  });

  it("claim: 행 targetId 불일치 -> 거부", async () => {
    const { db, store } = createFakeOptimisticFsDb(100_000_000);
    store.set("dsInbox/row-mismatch", { data: { id: "row-mismatch", kind: "lead", targetId: "REAL", targetKey: "REAL",status: "pending", claims: 0, leaseGen: 0 }, version: 1 });
    const port = createInboxReplayFs(db);
    const res = await port.claim({ id: "row-mismatch", owner: "w1", leaseMs: 30000, targetId: "WRONG" });
    expect(res.kind).toBe("lost");
    expect(store.get("dsInbox/row-mismatch")?.data.status).toBe("pending");
    expect(store.get("dsInbox/row-mismatch")?.version).toBe(1);
  });

  it("R1: due 51건 중 receivedAt 이 가장 이른 건의 nextAttemptAt 이 가장 늦음 -> 후보 50 의 맨 앞", async () => {
    const { db, store } = createFakeOptimisticFsDb(100_000_000);
    for (let i = 0; i <= 50; i++) {
      const id = `e${String(i).padStart(2, "0")}`;
      store.set(`dsInbox/${id}`, { data: { id, kind: "lead", targetKey: id, status: "pending", receivedAt: new Date(1000 + i).toISOString(), nextAttemptAt: new Date(10_000 - i).toISOString() }, version: 1 });
    }
    const list = await createInboxReplayFs(db).listReplayable({ limit: 50 });
    expect(list.length).toBe(50);
    expect(list[0].id).toBe("e00");
  });

  it("R5: claim 은 head 를 첫 읽기로 하고 targetId 를 필수로 받는다(행 불일치 거부)", async () => {
    const fake = createFakeOptimisticFsDb(100_000_000);
    fake.store.set("dsInbox/r5", { data: { id: "r5", kind: "lead", targetId: "T5", targetKey: "T5",status: "pending", claims: 0, leaseGen: 0, receivedAt: new Date(1000).toISOString() }, version: 1 });
    const port = createInboxReplayFs(fake.db);
    let txCalls = 0; const origTx = fake.db.runTransaction.bind(fake.db); fake.db.runTransaction = ((...a: any[]) => { txCalls++; return (origTx as any)(...a); }) as any;
    for (const t of [undefined, "", "   "]) // @ts-expect-error targetId 는 필수 인자다
      await expect(port.claim({ id: "r5", owner: "w", leaseMs: 30000, targetId: t })).rejects.toThrow("DS_REPLAY_CLAIM_TARGET_REQUIRED");
    expect(txCalls).toBe(0); fake.firstGets.length = 0;
    fake.strictHeadFirst = true;
    const bad = await port.claim({ id: "r5", owner: "w", leaseMs: 30000, targetId: "WRONG" });
    expect(bad.kind).toBe("lost");
    const ok = await port.claim({ id: "r5", owner: "w", leaseMs: 30000, targetId: "T5" });
    expect(ok.kind).toBe("claimed");
    expect(fake.firstGets.every((p) => p.startsWith("dsInboxHead/"))).toBe(true);
  });
  it("R6: complete 는 head → 행 순으로 읽고 종결 뒤 head 가 다음 미종결 건으로", async () => {
    const fake = createFakeOptimisticFsDb(100_000_000);
    const iso = (ms: number) => new Date(ms).toISOString();
    fake.store.set("dsInbox/c1", { data: { id: "c1", kind: "lead", targetId: "T6", targetKey: "T6",status: "processing", leaseOwner: "w", leaseGen: 1, claims: 1, receivedAt: iso(1000) }, version: 1 });
    fake.store.set("dsInbox/c2", { data: { id: "c2", kind: "lead", targetId: "T6", targetKey: "T6",status: "pending", claims: 0, leaseGen: 0, receivedAt: iso(2000) }, version: 1 });
    fake.store.set("dsInboxHead/T6", { data: { headId: "c1", headReceivedAt: iso(1000), headStatus: "processing", openCount: 2 }, version: 1 });
    fake.strictHeadFirst = true;
    expect(await createInboxReplayFs(fake.db).complete({ id: "c1", owner: "w", gen: 1, outcome: { status: "done" } })).toBe(true);
    expect(fake.store.get("dsInbox/c1")?.data.status).toBe("done");
    expect(fake.store.get("dsInboxHead/T6")?.data).toMatchObject({ headId: "c2", headStatus: "pending", openCount: 1 });
  });
  it("R7: 대상 열이 빈 행 T(targetId:null) 도 같은 논리 대상 — complete 의 다음 머리·resolve 의 경계에 잡힌다", async () => {
    const iso = (ms: number) => new Date(ms).toISOString();
    const f1 = createFakeOptimisticFsDb(100_000_000);
    f1.store.set("dsInbox/a", { data: { id: "a", kind: "lead", targetId: "T7", targetKey: "T7", status: "processing", leaseOwner: "w", leaseGen: 1, claims: 1, receivedAt: iso(1000) }, version: 1 });
    f1.store.set("dsInbox/T7", { data: { id: "T7", kind: "lead", targetId: null, targetKey: "T7", status: "pending", claims: 0, leaseGen: 0, receivedAt: iso(2000) }, version: 1 });
    f1.store.set("dsInboxHead/T7", { data: { headId: "a", headReceivedAt: iso(1000), headStatus: "processing", openCount: 2 }, version: 1 });
    expect(await createInboxReplayFs(f1.db).complete({ id: "a", owner: "w", gen: 1, outcome: { status: "done" } })).toBe(true);
    expect(f1.store.get("dsInboxHead/T7")?.data).toMatchObject({ headId: "T7", headStatus: "pending", openCount: 1 });

    const f2 = createFakeOptimisticFsDb(100_000_000);
    f2.store.set("dsInbox/h", { data: { id: "h", kind: "lead", targetId: "T8", targetKey: "T8", status: "conflict", claims: 0, leaseGen: 0, receivedAt: iso(1000) }, version: 1 });
    f2.store.set("dsInbox/T8", { data: { id: "T8", kind: "lead", targetId: null, targetKey: "T8", status: "failed", claims: 0, leaseGen: 0, receivedAt: iso(2000) }, version: 1 });
    f2.store.set("dsInbox/w", { data: { id: "w", kind: "lead", targetId: "T8", targetKey: "T8", status: "blocked_by_prior", claims: 0, leaseGen: 0, receivedAt: iso(3000) }, version: 1 });
    f2.store.set("dsInboxHead/T8", { data: { headId: "h", headReceivedAt: iso(1000), headStatus: "conflict", openCount: 3 }, version: 1 });
    const res = await createInboxReplayFs(f2.db).resolve({ id: "h", resolution: "resolved", actor: "admin" });
    expect(res.released).toEqual([]);
    expect(f2.store.get("dsInbox/w")?.data.status).toBe("blocked_by_prior");
    expect(f2.store.get("dsInboxHead/T8")?.data).toMatchObject({ headId: "T8" });
  });
  it("R8: targetKey 없는 옛 형식 행은 후보 조회 제외·claim·complete·resolve 거부·쓰기 0, 한도도 안 잡아먹는다", async () => {
    const fake = createFakeOptimisticFsDb(100_000_000);
    const iso = (ms: number) => new Date(ms).toISOString();
    for (let i = 0; i < 60; i++) fake.store.set(`dsInbox/old${i}`, { data: { id: `old${i}`, kind: "lead", targetId: null, status: "pending", claims: 0, leaseGen: 0, receivedAt: iso(1000 + i) }, version: 1 });
    fake.store.set("dsInbox/oldp", { data: { id: "oldp", kind: "lead", targetId: "TL", status: "processing", leaseOwner: "w", leaseGen: 1, claims: 1, receivedAt: iso(900) }, version: 1 });
    fake.store.set("dsInbox/oldc", { data: { id: "oldc", kind: "lead", targetId: null, status: "conflict", claims: 0, leaseGen: 0, receivedAt: iso(800) }, version: 1 });
    fake.store.set("dsInbox/blankp", { data: { id: "blankp", kind: "lead", targetId: "   ", targetKey: "   ", status: "processing", leaseOwner: "w", leaseGen: 1, claims: 1, receivedAt: iso(600) }, version: 1 });
    fake.store.set("dsInbox/blank", { data: { id: "blank", kind: "lead", targetId: "   ", targetKey: "   ", status: "pending", claims: 0, leaseGen: 0, receivedAt: iso(700) }, version: 1 });
    fake.store.set("dsInbox/new", { data: { id: "new", kind: "lead", targetId: null, targetKey: "new", status: "pending", claims: 0, leaseGen: 0, receivedAt: iso(5000) }, version: 1 });
    const port = createInboxReplayFs(fake.db);
    expect((await port.listReplayable({ limit: 50 })).map((r) => r.id)).toEqual(["new"]);
    expect((await port.claim({ id: "old0", owner: "w", leaseMs: 30000, targetId: "old0" })).kind).toBe("lost");
    expect(await port.complete({ id: "oldp", owner: "w", gen: 1, outcome: { status: "done" } })).toBe(false);
    expect(await port.complete({ id: "blankp", owner: "w", gen: 1, outcome: { status: "done" } })).toBe(false);
    await expect(port.resolve({ id: "oldc", resolution: "resolved", actor: "admin" })).rejects.toThrow("DS_REPLAY_LEGACY_ROW");
    for (const id of ["old0", "oldp", "oldc", "blankp"]) expect(fake.store.get(`dsInbox/${id}`)?.version).toBe(1);
    expect([...fake.store.keys()].filter((k) => k.startsWith("dsInboxHead/") || k.startsWith("dsInboxAudit/"))).toEqual([]);
  });
});