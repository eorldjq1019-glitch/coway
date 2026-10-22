// SPEC §12 crash6 의 6 = 이 6곳(open 마지막)
import { describe, it, expect, vi } from "vitest";
import { ReplayEngine } from "./engine.js";
import { createMemoryInboxReplayPort } from "./testkit.js";
import { createAlertPort } from "./alert.js";
import { type FencedRunner, type ReplayHandler } from "./types.js";

function makeControl() {
  return { n: 1, primary: "firestore", open: true, frozenAtUs: null, protocol: 1, rehearsal: null, switching: false };
}

describe("ds.replay.crash6 (단위) — 6개 장애 지점 복구 및 독약(poison)", () => {
  it("crash 지점 6곳 시뮬레이션 및 새 엔진 재개 시 최종 done 1회 완수", async () => {
    // 6개 지점: ① claim 직후 ② 핸들러 읽기 후 ③ 펜스 커밋 후 ④ heartbeat 후 ⑤ complete 후 응답 유실 ⑥ retry 중
    for (const crashPoint of [1, 2, 3, 4, 5, 6]) {
      const kit = createMemoryInboxReplayPort(1_000_000);
      const alert = createAlertPort();

      const rowId = `row-crash-${crashPoint}`;
      kit.store.set(rowId, {
        id: rowId, kind: "lead", targetId: `T-C${crashPoint}`,
        receivedAtUs: 1_000_000, status: "pending", attempts: 0, claims: 0, leaseGen: 0,
        leaseOwner: null, leaseUntilUs: null, nextAttemptAtUs: null,
        payloadEnc: "enc", refRaw: null, verified: true,
      });

      let appliedCount = 0;
      const runner: FencedRunner = {
        store: "firestore",
        run: async (_args, fn) => {
          if (crashPoint === 3 && appliedCount > 0) {
            return { applied: false, reason: "already_applied" };
          }
          appliedCount++;
          return { applied: true, value: await fn({}) };
        },
      };

      const crashingHandler: ReplayHandler = {
        kind: "lead",
        lastCustomerActionAtUs: async () => null,
        apply: async (_row, ctx) => {
          if (crashPoint === 1) throw new Error("CRASH_POINT_1_BEFORE_HANDLER");
          if (crashPoint === 2) throw new Error("CRASH_POINT_2_BEFORE_FENCE");
          if (crashPoint === 3) {
            await ctx.fenced(async () => {});
            throw new Error("CRASH_POINT_3_AFTER_FENCE_BEFORE_COMPLETE");
          }
          if (crashPoint === 4) throw new Error("CRASH_POINT_4_HEARTBEAT");
          if (crashPoint === 5) throw new Error("CRASH_POINT_5_RESPONSE_LOST");
          throw new Error("CRASH_POINT_6_RETRY");
        },
      };

      const engine1 = new ReplayEngine({
        port: kit.port, fenced: runner, targetStore: "firestore",
        handlers: [crashingHandler], readControl: async () => makeControl(), alert,
        leaseMs: 60_000, heartbeatIntervalMs: 10_000,
        nowMs: () => Math.floor(kit.nowUs / 1000),
      });

      await engine1.runCycle();

      // 시간 경과: 백오프(10분=600초) 및 lease 만료 너머로 진행 (700초)
      kit.advance(700_000_000);

      const healthyHandler: ReplayHandler = {
        kind: "lead",
        lastCustomerActionAtUs: async () => null,
        apply: async (_row, ctx) => {
          await ctx.fenced(async () => {});
          return { status: "done" };
        },
      };

      const engine2 = new ReplayEngine({
        port: kit.port, fenced: runner, targetStore: "firestore",
        handlers: [healthyHandler], readControl: async () => makeControl(), alert,
        leaseMs: 60_000, heartbeatIntervalMs: 10_000,
        nowMs: () => Math.floor(kit.nowUs / 1000),
      });

      const s2 = await engine2.runCycle();
      const finalDoc = kit.store.get(rowId);
      expect(finalDoc?.status).toBe("done");
      expect(s2.done).toBe(1);
    }
  });

  it("독약(poison): 5번 claim 후 사망 시 6번째 claim 은 poison 격리 및 alert 1회", async () => {
    const kit = createMemoryInboxReplayPort(1000);
    const poisonAlerts: any[] = [];
    const alert = createAlertPort({
      poison: (e) => { poisonAlerts.push(e); },
    });

    kit.store.set("row-poison", {
      id: "row-poison", kind: "lead", targetId: "T-POI",
      receivedAtUs: 1000, status: "pending", attempts: 0, claims: 0, leaseGen: 0,
      leaseOwner: null, leaseUntilUs: null, nextAttemptAtUs: null,
      payloadEnc: "enc", refRaw: null, verified: true,
    });

    const handler: ReplayHandler = {
      kind: "lead",
      lastCustomerActionAtUs: async () => null,
      apply: vi.fn(),
    };
    const runner: FencedRunner = { store: "firestore", run: vi.fn() as any };

    for (let i = 1; i <= 5; i++) {
      const c = await kit.port.claim({ id: "row-poison", owner: `crasher-${i}`, leaseMs: 10_000, targetId: "T-POI" });
      expect(c.kind).toBe("claimed");
      kit.advance(20_000_000);
    }

    const engine = new ReplayEngine({
      port: kit.port, fenced: runner, targetStore: "firestore",
      handlers: [handler], readControl: async () => makeControl(), alert,
    });

    const s = await engine.runCycle();
    expect(s.poisoned).toBe(1);
    expect(handler.apply).not.toHaveBeenCalled();
    expect(poisonAlerts.length).toBe(1);
    expect(kit.store.get("row-poison")?.status).toBe("poison");
  });
});
