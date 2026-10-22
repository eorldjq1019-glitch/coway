import { describe, it, expect, vi } from "vitest";
import { ReplayEngine } from "./engine.js";
import { createMemoryInboxReplayPort } from "./testkit.js";
import { createAlertPort } from "./alert.js";
import { type FencedRunner, type ReplayHandler } from "./types.js";

function makeControl() {
  return { n: 1, primary: "firestore", open: true, frozenAtUs: null, protocol: 1, rehearsal: null, switching: false };
}

describe("ds.replay.budget (단위) — 함수 시한 및 작업 상한 예산", () => {
  it("생성 검증: taskCapMs/여유/시한 0, 음수, 소수, NaN 및 시한 <= taskCapMs+여유 throws", () => {
    const kit = createMemoryInboxReplayPort();
    const alert = createAlertPort();
    const runner: FencedRunner = { store: "firestore", run: vi.fn() as any };

    expect(() =>
      new ReplayEngine({
        port: kit.port, fenced: runner, targetStore: "firestore",
        handlers: [], readControl: async () => makeControl(), alert,
        functionDeadlineMs: 30_000, taskCapMs: 25_000, graceMs: 5_000,
      })
    ).toThrow();

    expect(() =>
      new ReplayEngine({
        port: kit.port, fenced: runner, targetStore: "firestore",
        handlers: [], readControl: async () => makeControl(), alert,
        taskCapMs: 0,
      })
    ).toThrow();
    expect(() =>
      new ReplayEngine({
        port: kit.port, fenced: runner, targetStore: "firestore",
        handlers: [], readControl: async () => makeControl(), alert,
        graceMs: -100,
      })
    ).toThrow();
    expect(() =>
      new ReplayEngine({
        port: kit.port, fenced: runner, targetStore: "firestore",
        handlers: [], readControl: async () => makeControl(), alert,
        functionDeadlineMs: NaN,
      })
    ).toThrow();
  });

  it("남은 시간 경계: 24,999ms -> claim 0회, 25,000ms -> claim 1회", async () => {
    const kit = createMemoryInboxReplayPort(1000);
    const alert = createAlertPort();

    kit.store.set("row-b", {
      id: "row-b", kind: "lead", targetId: "TB", receivedAtUs: 1000,
      status: "pending", attempts: 0, claims: 0, leaseGen: 0,
      leaseOwner: null, leaseUntilUs: null, nextAttemptAtUs: null,
      payloadEnc: "enc", refRaw: null, verified: true,
    });

    const runner: FencedRunner = {
      store: "firestore",
      run: async (_args, fn) => ({ applied: true, value: await fn({}) }),
    };
    const handler: ReplayHandler = {
      kind: "lead",
      lastCustomerActionAtUs: async () => null,
      apply: async (_r, ctx) => {
        await ctx.fenced(async () => {});
        return { status: "done" };
      },
    };

    // 1. 남은 시간 24,999ms (30,000 - 5,001) -> claim 0회
    let count1 = 0;
    const engine1 = new ReplayEngine({
      port: kit.port, fenced: runner, targetStore: "firestore",
      handlers: [handler], readControl: async () => makeControl(), alert,
      functionDeadlineMs: 30_000, taskCapMs: 20_000, graceMs: 5_000,
      nowMs: () => {
        count1++;
        return count1 === 1 ? 1_000_000 : 1_005_001;
      },
    });
    const s1 = await engine1.runCycle();
    expect(s1.claimed).toBe(0);

    // 2. 남은 시간 25,000ms (30,000 - 5,000) -> claim 1회
    let count2 = 0;
    const engine2 = new ReplayEngine({
      port: kit.port, fenced: runner, targetStore: "firestore",
      handlers: [handler], readControl: async () => makeControl(), alert,
      functionDeadlineMs: 30_000, taskCapMs: 20_000, graceMs: 5_000,
      nowMs: () => {
        count2++;
        return count2 === 1 ? 1_000_000 : 1_005_000;
      },
    });
    const s2 = await engine2.runCycle();
    expect(s2.claimed).toBe(1);
    expect(s2.done).toBe(1);
  });

  it("작업 상한 도달 시 AbortSignal abort 및 retry(TIMEOUT)", async () => {
    const kit = createMemoryInboxReplayPort(1000);
    const alert = createAlertPort();

    kit.store.set("row-timeout", {
      id: "row-timeout", kind: "lead", targetId: "TTO", receivedAtUs: 1000,
      status: "pending", attempts: 0, claims: 0, leaseGen: 0,
      leaseOwner: null, leaseUntilUs: null, nextAttemptAtUs: null,
      payloadEnc: "enc", refRaw: null, verified: true,
    });

    const runner: FencedRunner = { store: "firestore", run: vi.fn() as any };

    const handler: ReplayHandler = {
      kind: "lead",
      lastCustomerActionAtUs: async () => null,
      apply: async (_r, ctx) => {
        return new Promise((resolve) => {
          ctx.signal.addEventListener("abort", () => {
            // signal abort 감지
          });
          setTimeout(() => resolve({ status: "done" }), 5000);
        });
      },
    };

    const engine = new ReplayEngine({
      port: kit.port, fenced: runner, targetStore: "firestore",
      handlers: [handler], readControl: async () => makeControl(), alert,
      functionDeadlineMs: 60_000, taskCapMs: 50, graceMs: 5_000,
    });

    const s = await engine.runCycle();
    expect(s.retried).toBe(1);
    const doc = kit.store.get("row-timeout");
    expect(doc?.status).toBe("pending");
    expect(doc?.attempts).toBe(1);
  });
});
