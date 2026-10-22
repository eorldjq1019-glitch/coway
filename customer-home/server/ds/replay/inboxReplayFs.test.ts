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
      store.set(`dsInbox/${partial.id}`, {
        data: {
          id: partial.id,
          kind: partial.kind ?? "lead",
          targetId: partial.targetId ?? null,
          receivedAt: new Date(Math.floor((partial.receivedAtUs ?? 100_000_000) / 1000)).toISOString(),
          status: partial.status ?? "pending",
          attempts: partial.attempts ?? 0,
          claims: partial.claims ?? 0,
          leaseGen: partial.leaseGen ?? 0,
          leaseOwner: partial.leaseOwner ?? null,
          leaseUntil: partial.leaseUntilUs ? new Date(Math.floor(partial.leaseUntilUs / 1000)).toISOString() : null,
          nextAttemptAt: partial.nextAttemptAtUs ? new Date(Math.floor(partial.nextAttemptAtUs / 1000)).toISOString() : null,
          payloadEnc: partial.payloadEnc ?? "enc",
          refRaw: partial.refRaw ?? null,
          verified: partial.verified ?? true,
        },
        version: 1,
      });
    },
    advanceTimeUs(us: number) {
      fake.advance(us);
    },
    async getAuditCount() {
      let count = 0;
      for (const k of store.keys()) if (k.startsWith("dsInboxAudit/")) count++;
      return count;
    },
    async getLastAudit() {
      const audits: any[] = [];
      for (const [k, v] of store.entries()) {
        if (k.startsWith("dsInboxAudit/")) audits.push(v.data);
      }
      return audits[audits.length - 1];
    },
  };
  return harness;
});

describe("ds.replay.inboxFs (단위) — tx-ledger 및 WORM 소스 검증", () => {
  it("동시 claim: 1명만 claimed, 나머지 lost", async () => {
    const { db, store } = createFakeOptimisticFsDb(100_000_000);
    store.set("dsInbox/race-1", {
      data: { id: "race-1", kind: "lead", status: "pending", claims: 0, leaseGen: 0 },
      version: 1,
    });
    const port = createInboxReplayFs(db);
    const [r1, r2] = await Promise.all([
      port.claim({ id: "race-1", owner: "w1", leaseMs: 30000 }),
      port.claim({ id: "race-1", owner: "w2", leaseMs: 30000 }),
    ]);
    const claimed = [r1, r2].filter((r) => r.kind === "claimed").length;
    const lost = [r1, r2].filter((r) => r.kind === "lost").length;
    expect(claimed).toBe(1);
    expect(lost).toBe(1);
  });

  it("complete: status 및 outcome 전이 원자성", async () => {
    const { db, store } = createFakeOptimisticFsDb(100_000_000);
    store.set("dsInbox/comp-1", {
      data: { id: "comp-1", kind: "lead", status: "processing", leaseOwner: "w1", leaseGen: 1, claims: 1 },
      version: 1,
    });
    const port = createInboxReplayFs(db);
    const ok = await port.complete({ id: "comp-1", owner: "w1", gen: 1, outcome: { status: "done" } });
    expect(ok).toBe(true);
    expect(store.get("dsInbox/comp-1")?.data.status).toBe("done");
    expect(store.get("dsInbox/comp-1")?.data.claims).toBe(0);
  });

  it("heartbeat: 소유자·세대 일치 시 lease 연장", async () => {
    const { db, store } = createFakeOptimisticFsDb(100_000_000);
    store.set("dsInbox/hb-1", {
      data: { id: "hb-1", kind: "lead", status: "processing", leaseOwner: "w1", leaseGen: 1 },
      version: 1,
    });
    const port = createInboxReplayFs(db);
    const ok = await port.heartbeat({ id: "hb-1", owner: "w1", gen: 1, leaseMs: 60000 });
    expect(ok).toBe(true);
    const bad = await port.heartbeat({ id: "hb-1", owner: "w1", gen: 0, leaseMs: 60000 });
    expect(bad).toBe(false);
  });

  it("resolve: 차단 행 해제 및 감사 문서 원자 기록", async () => {
    const { db, store } = createFakeOptimisticFsDb(100_000_000);
    store.set("dsInbox/res-1", {
      data: { id: "res-1", kind: "lead", status: "conflict", targetId: "T1", claims: 0, leaseGen: 0 },
      version: 1,
    });
    store.set("dsInbox/res-2", {
      data: { id: "res-2", kind: "lead", status: "blocked_by_prior", targetId: "T1", claims: 0, leaseGen: 0 },
      version: 1,
    });
    const port = createInboxReplayFs(db);
    const res = await port.resolve({ id: "res-1", resolution: "resolved", actor: "admin-1" });
    expect(res.released).toEqual(["res-2"]);
    expect(store.get("dsInbox/res-1")?.data.status).toBe("resolved");
    expect(store.get("dsInbox/res-2")?.data.status).toBe("pending");
  });

  it("감사 create 실패 시: 행 상태 및 풀려야 할 행 모두 롤백", async () => {
    const fake = createFakeOptimisticFsDb(100_000_000);
    fake.store.set("dsInbox/fail-1", {
      data: { id: "fail-1", kind: "lead", status: "conflict", targetId: "T2", claims: 0, leaseGen: 0 },
      version: 1,
    });
    fake.store.set("dsInbox/fail-2", {
      data: { id: "fail-2", kind: "lead", status: "blocked_by_prior", targetId: "T2", claims: 0, leaseGen: 0 },
      version: 1,
    });
    fake.failAuditCreate = true;
    const port = createInboxReplayFs(fake.db);

    await expect(
      port.resolve({ id: "fail-1", resolution: "resolved", actor: "admin-err" })
    ).rejects.toThrow("INJECTED_AUDIT_CREATE_FAILURE");

    // 롤백 확인
    expect(fake.store.get("dsInbox/fail-1")?.data.status).toBe("conflict");
    expect(fake.store.get("dsInbox/fail-2")?.data.status).toBe("blocked_by_prior");
  });

  it("소스 검사 시험: inboxReplayFs 소스에 dsInboxAudit 의 update/set/delete 호출이 없음", () => {
    const srcPath = path.join(__dirname, "inboxReplayFs.ts");
    const src = fs.readFileSync(srcPath, "utf-8");

    const forbidden = [
      /dsInboxAudit[^;]*\.(update|set|delete)/,
      /\.update\([^)]*dsInboxAudit/,
      /\.set\([^)]*dsInboxAudit/,
      /\.delete\([^)]*dsInboxAudit/,
    ];
    for (const f of forbidden) {
      expect(src).not.toMatch(f);
    }
  });
});
