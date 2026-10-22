import { describe, it, expect, vi } from "vitest";
import { ReplayEngine } from "./engine.js";
import { createMemoryInboxReplayPort } from "./testkit.js";
import { createAlertPort } from "./alert.js";
import { DsFenceError } from "../control.js";
import {
  type FencedRunner,
  type ReplayHandler,
  ReplayMarkerMismatchError,
} from "./types.js";

const DEFAULT_HASH = "a".repeat(64);
const DIFF_HASH = "b".repeat(64);

function makeControl(overrides: any = {}) {
  return {
    n: 1, primary: "firestore", open: true, frozenAtUs: null,
    protocol: 1, rehearsal: null, switching: false, ...overrides,
  };
}

describe("ds.replay.leaseSteal (단위) 및 제어·targetStore 검증", () => {
  it("생성 검증: targetStore 와 FencedRunner.store 어긋남 시 throws", () => {
    const kit = createMemoryInboxReplayPort();
    const alert = createAlertPort();
    const runner: FencedRunner = { store: "firestore", run: vi.fn() as any };

    expect(() =>
      new ReplayEngine({ port: kit.port, fenced: runner, targetStore: "supabase", handlers: [], readControl: async () => makeControl(), alert })
    ).toThrow();
  });

  it("targetStore 불일치 시: 사이클 즉시 종료 (not_target_primary), 조회 0건", async () => {
    const kit = createMemoryInboxReplayPort(), alert = createAlertPort();
    const runner: FencedRunner = { store: "firestore", run: vi.fn() as any };
    const engine = new ReplayEngine({
      port: kit.port, fenced: runner, targetStore: "firestore", handlers: [],
      readControl: async () => makeControl({ primary: "supabase" }), alert,
    });
    const summary = await engine.runCycle();
    expect(summary.blocked).toBe("not_target_primary");
    expect(summary.listed).toBe(0);
    expect(summary.claimed).toBe(0);
  });

  it("제어 레코드 닫힘(open=false) 및 unreadable 시 즉시 차단", async () => {
    const kit = createMemoryInboxReplayPort(), alert = createAlertPort();
    const runner: FencedRunner = { store: "firestore", run: vi.fn() as any };
    const engineClosed = new ReplayEngine({
      port: kit.port, fenced: runner, targetStore: "firestore", handlers: [],
      readControl: async () => makeControl({ open: false }), alert,
    });
    expect((await engineClosed.runCycle()).blocked).toBe("control_closed");

    const engineUnreadable = new ReplayEngine({
      port: kit.port, fenced: runner, targetStore: "firestore", handlers: [],
      readControl: async () => null, alert,
    });
    expect((await engineUnreadable.runCycle()).blocked).toBe("control_unreadable");
  });

  it("leaseSteal (a): A 멈춤 -> B gen2 적용 -> A 깨어남 fenced 거부, A complete 0회", async () => {
    const kit = createMemoryInboxReplayPort(1000);
    const alert = createAlertPort();
    kit.store.set("row-steal", {
      id: "row-steal", kind: "lead", targetId: "T1", receivedAtUs: 1000,
      status: "pending", attempts: 0, claims: 0, leaseGen: 0,
      leaseOwner: null, leaseUntilUs: null, nextAttemptAtUs: null,
      payloadEnc: "enc", refRaw: null, verified: true,
    });

    let currentFenceGen = 0;
    const runner: FencedRunner = {
      store: "firestore",
      async run(args, fn) {
        if (args.gen < currentFenceGen) {
          throw new Error("REPLAY_FENCED_ERROR");
        }
        currentFenceGen = args.gen;
        const val = await fn({});
        return { applied: true, value: val };
      },
    };

    // A의 claim (gen 1)
    const claimA = await kit.port.claim({ id: "row-steal", owner: "worker-A", leaseMs: 10_000, targetId: "T1" });
    expect(claimA.kind).toBe("claimed");
    if (claimA.kind !== "claimed") return;
    expect(claimA.gen).toBe(1);

    // 시간 경과: lease 만료
    kit.advance(20_000_000);

    // B의 claim (gen 2) 및 적용
    const claimB = await kit.port.claim({ id: "row-steal", owner: "worker-B", leaseMs: 10_000, targetId: "T1" });
    expect(claimB.kind).toBe("claimed");
    if (claimB.kind !== "claimed") return;
    expect(claimB.gen).toBe(2);

    await runner.run({ id: "row-steal", gen: 2, hash: DEFAULT_HASH }, async () => "applied-B");
    await kit.port.complete({ id: "row-steal", owner: "worker-B", gen: 2, outcome: { status: "done" } });

    // A 가 뒤늦게 fenced 호출 시 거부
    await expect(
      runner.run({ id: "row-steal", gen: 1, hash: DEFAULT_HASH }, async () => "applied-A")
    ).rejects.toThrow("REPLAY_FENCED_ERROR");

    // A 의 complete 시도 거부 (gen 불일치)
    const completeA = await kit.port.complete({
      id: "row-steal", owner: "worker-A", gen: 1, outcome: { status: "done" },
    });
    expect(completeA).toBe(false);
  });

  it("마커 hash 불일치: conflict 전이 및 alert 1회", async () => {
    const kit = createMemoryInboxReplayPort(1000);
    const alertCalls: any[] = [];
    const alert = createAlertPort({
      conflict: (e) => { alertCalls.push(e); },
      markerMismatch: (e) => { alertCalls.push(e); },
    });

    kit.store.set("row-hash", {
      id: "row-hash", kind: "lead", targetId: "T1", receivedAtUs: 1000,
      status: "pending", attempts: 0, claims: 0, leaseGen: 0,
      leaseOwner: null, leaseUntilUs: null, nextAttemptAtUs: null,
      payloadEnc: "enc", refRaw: null, verified: true,
    });

    const runner: FencedRunner = {
      store: "firestore",
      async run() {
        throw new ReplayMarkerMismatchError();
      },
    };

    const handler: ReplayHandler = {
      kind: "lead",
      lastCustomerActionAtUs: async () => null,
      apply: async (_row, ctx) => {
        await ctx.fenced(async () => {});
        return { status: "done" };
      },
    };

    const engine = new ReplayEngine({
      port: kit.port, fenced: runner, targetStore: "firestore",
      handlers: [handler], readControl: async () => makeControl(), alert,
    });

    const s = await engine.runCycle();
    expect(s.conflict).toBe(1);
    expect(kit.store.get("row-hash")?.status).toBe("conflict");
    expect(alertCalls.length).toBeGreaterThanOrEqual(1);
  });

  it("경보 실패 격리: alert.conflict 가 throw -> 건은 conflict 로 complete, 다음 건 계속", async () => {
    const kit = createMemoryInboxReplayPort(1000);
    const alert = createAlertPort({
      conflict: () => { throw new Error("ALERT_BOOM"); },
    });
    kit.store.set("row-c1", {
      id: "row-c1", kind: "lead", targetId: "T1", receivedAtUs: 1000, status: "pending",
      attempts: 0, claims: 0, leaseGen: 0, leaseOwner: null, leaseUntilUs: null, nextAttemptAtUs: null,
      payloadEnc: "enc", refRaw: null, verified: true,
    });
    kit.store.set("row-c2", {
      id: "row-c2", kind: "lead", targetId: "T2", receivedAtUs: 2000, status: "pending",
      attempts: 0, claims: 0, leaseGen: 0, leaseOwner: null, leaseUntilUs: null, nextAttemptAtUs: null,
      payloadEnc: "enc", refRaw: null, verified: true,
    });
    const runner: FencedRunner = {
      store: "firestore",
      async run(args) {
        if (args.id === "row-c1") throw new ReplayMarkerMismatchError();
        return { applied: true, value: "ok" };
      },
    };
    const handler: ReplayHandler = {
      kind: "lead",
      lastCustomerActionAtUs: async () => null,
      apply: async (row, ctx) => { await ctx.fenced(async () => {}); return { status: "done" }; },
    };
    const engine = new ReplayEngine({
      port: kit.port, fenced: runner, targetStore: "firestore",
      handlers: [handler], readControl: async () => makeControl(), alert,
    });
    const s = await engine.runCycle();
    expect(s.conflict).toBe(1);
    expect(s.done).toBe(1);
    expect(kit.store.get("row-c1")?.status).toBe("conflict");
    expect(kit.store.get("row-c2")?.status).toBe("done");
  });
});
