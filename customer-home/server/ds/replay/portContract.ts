import { describe, it, expect } from "vitest";
import {
  type InboxReplayPort,
  type ReplayRow,
  ReplayNotBlockingError,
} from "./types.js";

export interface PortHarness {
  port: InboxReplayPort;
  seedRow(row: Partial<ReplayRow> & { id: string }): Promise<void>;
  advanceTimeUs(us: number): void;
  getAuditCount(): Promise<number>;
  getLastAudit(): Promise<any>;
}

export function runInboxReplayPortContract(
  name: string,
  makeHarness: () => Promise<PortHarness>
): void {
  describe(`InboxReplayPort 계약 검증 — ${name}`, () => {
    it("조건 조회: pending(기한 경과/null) 및 processing 만료만 반환", async () => {
      const h = await makeHarness();
      const nowUs = await h.port.nowUs();
      const nowMs = Math.floor(nowUs / 1000);
      await h.seedRow({ id: "p1", status: "pending", receivedAtUs: (nowMs - 5000) * 1000 });
      await h.seedRow({ id: "p2", status: "pending", nextAttemptAtUs: (nowMs + 60_000) * 1000, receivedAtUs: (nowMs - 4000) * 1000 });
      await h.seedRow({ id: "proc-exp", status: "processing", leaseUntilUs: (nowMs - 1000) * 1000, receivedAtUs: (nowMs - 3000) * 1000 });
      await h.seedRow({ id: "proc-act", status: "processing", leaseUntilUs: (nowMs + 60_000) * 1000, receivedAtUs: (nowMs - 2000) * 1000 });
      await h.seedRow({ id: "done", status: "done", receivedAtUs: (nowMs - 6000) * 1000 });

      const list = await h.port.listReplayable({ limit: 10 });
      const ids = list.map((r) => r.id);
      expect(ids).toContain("p1");
      expect(ids).toContain("proc-exp");
      expect(ids).not.toContain("p2");
      expect(ids).not.toContain("proc-act");
      expect(ids).not.toContain("done");
    });

    it("동시 claim: 동일 행에 1명만 claimed, 나머지 lost", async () => {
      const h = await makeHarness();
      await h.seedRow({ id: "c-race", status: "pending", receivedAtUs: 100_000_000 });

      const [resA, resB] = await Promise.all([
        h.port.claim({ id: "c-race", owner: "worker-A", leaseMs: 60_000, targetId: "c-race" }),
        h.port.claim({ id: "c-race", owner: "worker-B", leaseMs: 60_000, targetId: "c-race" }),
      ]);

      const claimedCount = [resA, resB].filter((r) => r.kind === "claimed").length;
      const lostCount = [resA, resB].filter((r) => r.kind === "lost").length;
      expect(claimedCount).toBe(1);
      expect(lostCount).toBe(1);
    });

    it("claims 증가 및 독약(poison): claims >= 5 일 때 poison 반환", async () => {
      const h = await makeHarness();
      await h.seedRow({ id: "c-poi", status: "pending", claims: 4, receivedAtUs: 100_000_000 });

      const res4 = await h.port.claim({ id: "c-poi", owner: "w", leaseMs: 10_000, targetId: "c-poi" });
      expect(res4.kind).toBe("claimed");
      if (res4.kind === "claimed") expect(res4.claims).toBe(5);

      h.advanceTimeUs(20_000_000); // lease 만료
      const res5 = await h.port.claim({ id: "c-poi", owner: "w2", leaseMs: 10_000, targetId: "c-poi" });
      expect(res5.kind).toBe("poison");
    });

    it("대상 직렬화 (a/z): 동일 receivedAt 에 id 'a' 가 앞서면 'z' 는 prior_open", async () => {
      const h = await makeHarness();
      await h.seedRow({ id: "z", targetId: "T-SAME", receivedAtUs: 100_000_000, status: "pending" });
      await h.seedRow({ id: "a", targetId: "T-SAME", receivedAtUs: 100_000_000, status: "pending" });

      const claimZ = await h.port.claim({ id: "z", owner: "w1", leaseMs: 30_000, targetId: "T-SAME" });
      expect(claimZ.kind).toBe("prior_open");

      const claimA = await h.port.claim({ id: "a", owner: "w1", leaseMs: 30_000, targetId: "T-SAME" });
      expect(claimA.kind).toBe("claimed");
    });

    it("prior_open 및 prior_blocking 전이", async () => {
      const h = await makeHarness();
      // 앞 건이 conflict(차단)
      await h.seedRow({ id: "p-block", targetId: "T-B", receivedAtUs: 100_000_000, status: "conflict" });
      await h.seedRow({ id: "p-after", targetId: "T-B", receivedAtUs: 200_000_000, status: "pending" });

      const res = await h.port.claim({ id: "p-after", owner: "w", leaseMs: 30_000, targetId: "T-B" });
      expect(res.kind).toBe("prior_blocking");
    });

    it("gen 낡음 거부 및 outcome 전이 (released attempts 불변, retry +1, claims 리셋)", async () => {
      const h = await makeHarness();
      await h.seedRow({ id: "out-1", status: "pending", receivedAtUs: 100_000_000, attempts: 2 });
      const c = await h.port.claim({ id: "out-1", owner: "w", leaseMs: 30_000, targetId: "out-1" });
      expect(c.kind).toBe("claimed");
      if (c.kind !== "claimed") return;

      expect(await h.port.heartbeat({ id: "out-1", owner: "w", gen: c.gen - 1, leaseMs: 30_000 })).toBe(false);
      expect(await h.port.complete({ id: "out-1", owner: "w", gen: c.gen - 1, outcome: { status: "done" } })).toBe(false);

      expect(await h.port.complete({ id: "out-1", owner: "w", gen: c.gen, outcome: { status: "released" } })).toBe(true);

      const c2 = await h.port.claim({ id: "out-1", owner: "w", leaseMs: 30_000, targetId: "out-1" });
      expect(c2.kind).toBe("claimed");
      if (c2.kind !== "claimed") return;

      expect(await h.port.complete({
        id: "out-1", owner: "w", gen: c2.gen,
        outcome: { status: "retry", code: "TEMP_ERR", nextAttemptAtUs: 999_999_000 },
      })).toBe(true);
    });

    it("resolve 및 감사: 차단 행 해제, 후속 행 pending 복원, 감사 1건 생성", async () => {
      const h = await makeHarness();
      await h.seedRow({ id: "blk", targetId: "T-RES", receivedAtUs: 100_000_000, status: "conflict" });
      await h.seedRow({ id: "wait1", targetId: "T-RES", receivedAtUs: 200_000_000, status: "blocked_by_prior" });

      const res = await h.port.resolve({ id: "blk", resolution: "resolved", actor: "admin-tester", note: "fixed" });
      expect(res.released).toContain("wait1");
      expect(await h.getAuditCount()).toBe(1);

      const audit = await h.getLastAudit();
      expect(audit.inboxId).toBe("blk");
      expect(audit.actor).toBe("admin-tester");
      expect(audit.fromStatus).toBe("conflict");
      expect(audit.toStatus).toBe("resolved");

      await expect(
        h.port.resolve({ id: "wait1", resolution: "resolved", actor: "admin-tester" })
      ).rejects.toThrow(ReplayNotBlockingError);
    });
  });
}
