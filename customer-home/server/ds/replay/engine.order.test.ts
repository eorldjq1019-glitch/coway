import { describe, it, expect, vi } from "vitest";
import { ReplayEngine } from "./engine.js";
import { createMemoryInboxReplayPort } from "./testkit.js";
import { createAlertPort } from "./alert.js";
import { type FencedRunner, type ReplayHandler } from "./types.js";

function makeControl() {
  return { n: 1, primary: "firestore", open: true, frozenAtUs: null, protocol: 1, rehearsal: null, switching: false };
}

describe("ds.replay.perTargetOrder (단위)", () => {
  it("A(10)·B(20): A 완료 시 B 진행, A 실패/재시도 시 B 는 prior_open", async () => {
    const kit = createMemoryInboxReplayPort(1000);
    const alert = createAlertPort();

    kit.store.set("A", {
      id: "A", kind: "lead", targetId: "T1", receivedAtUs: 10_000,
      status: "pending", attempts: 0, claims: 0, leaseGen: 0,
      leaseOwner: null, leaseUntilUs: null, nextAttemptAtUs: null,
      payloadEnc: "enc", refRaw: null, verified: true,
    });
    kit.store.set("B", {
      id: "B", kind: "lead", targetId: "T1", receivedAtUs: 20_000,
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
      apply: async (row, ctx) => {
        await ctx.fenced(async () => {});
        return { status: "done" };
      },
    };

    const engine = new ReplayEngine({
      port: kit.port, fenced: runner, targetStore: "firestore",
      handlers: [handler], readControl: async () => makeControl(), alert,
    });

    // 한 사이클 안에서 A done 후 B 도 진행되어 둘 다 done
    const s = await engine.runCycle();
    expect(s.claimed).toBe(2);
    expect(s.done).toBe(2);
    expect(kit.store.get("A")?.status).toBe("done");
    expect(kit.store.get("B")?.status).toBe("done");
  });

  it("앞 건 차단(conflict/failed) 시 뒤 건 prior_blocking 및 status blocked_by_prior 전이", async () => {
    const kit = createMemoryInboxReplayPort(1000);
    const alert = createAlertPort();

    kit.store.set("A-block", {
      id: "A-block", kind: "lead", targetId: "T2", receivedAtUs: 10_000,
      status: "conflict", attempts: 1, claims: 0, leaseGen: 1,
      leaseOwner: null, leaseUntilUs: null, nextAttemptAtUs: null,
      payloadEnc: "enc", refRaw: null, verified: true,
    });
    kit.store.set("B-wait", {
      id: "B-wait", kind: "lead", targetId: "T2", receivedAtUs: 20_000,
      status: "pending", attempts: 0, claims: 0, leaseGen: 0,
      leaseOwner: null, leaseUntilUs: null, nextAttemptAtUs: null,
      payloadEnc: "enc", refRaw: null, verified: true,
    });

    const applySpy = vi.fn();
    const handler: ReplayHandler = {
      kind: "lead",
      lastCustomerActionAtUs: async () => null,
      apply: applySpy,
    };

    const runner: FencedRunner = { store: "firestore", run: vi.fn() as any };
    const engine = new ReplayEngine({
      port: kit.port, fenced: runner, targetStore: "firestore",
      handlers: [handler], readControl: async () => makeControl(), alert,
    });

    const s = await engine.runCycle();
    expect(s.blockedMarked).toBe(1);
    expect(applySpy).not.toHaveBeenCalled();
    expect(kit.store.get("B-wait")?.status).toBe("blocked_by_prior");
  });

  it("superseded: lastCustomerActionAtUs >= receivedAtUs 일 때 apply 0회 및 superseded", async () => {
    const kit = createMemoryInboxReplayPort(1000);
    const alert = createAlertPort();

    kit.store.set("row-sup", {
      id: "row-sup", kind: "lead", targetId: "T3", receivedAtUs: 50_000,
      status: "pending", attempts: 0, claims: 0, leaseGen: 0,
      leaseOwner: null, leaseUntilUs: null, nextAttemptAtUs: null,
      payloadEnc: "enc", refRaw: null, verified: true,
    });

    const applySpy = vi.fn();
    const handler: ReplayHandler = {
      kind: "lead",
      lastCustomerActionAtUs: async () => 50_000, // 같으면 포함
      apply: applySpy,
    };

    const runner: FencedRunner = { store: "firestore", run: vi.fn() as any };
    const engine = new ReplayEngine({
      port: kit.port, fenced: runner, targetStore: "firestore",
      handlers: [handler], readControl: async () => makeControl(), alert,
    });

    const s = await engine.runCycle();
    expect(s.superseded).toBe(1);
    expect(applySpy).not.toHaveBeenCalled();
    expect(kit.store.get("row-sup")?.status).toBe("superseded");
  });

  it("다른 target 은 차단되지 않고 정상 진행", async () => {
    const kit = createMemoryInboxReplayPort(1000);
    const alert = createAlertPort();

    kit.store.set("A-blk", {
      id: "A-blk", kind: "lead", targetId: "T-BLK", receivedAtUs: 10_000,
      status: "failed", attempts: 6, claims: 0, leaseGen: 1,
      leaseOwner: null, leaseUntilUs: null, nextAttemptAtUs: null,
      payloadEnc: "enc", refRaw: null, verified: true,
    });
    kit.store.set("Other-ok", {
      id: "Other-ok", kind: "lead", targetId: "T-OTHER", receivedAtUs: 20_000,
      status: "pending", attempts: 0, claims: 0, leaseGen: 0,
      leaseOwner: null, leaseUntilUs: null, nextAttemptAtUs: null,
      payloadEnc: "enc", refRaw: null, verified: true,
    });

    const handler: ReplayHandler = {
      kind: "lead",
      lastCustomerActionAtUs: async () => null,
      apply: async (_row, ctx) => {
        await ctx.fenced(async () => {});
        return { status: "done" };
      },
    };
    const runner: FencedRunner = {
      store: "firestore",
      run: async (_args, fn) => ({ applied: true, value: await fn({}) }),
    };

    const engine = new ReplayEngine({
      port: kit.port, fenced: runner, targetStore: "firestore",
      handlers: [handler], readControl: async () => makeControl(), alert,
    });

    const s = await engine.runCycle();
    expect(s.done).toBe(1);
    expect(kit.store.get("Other-ok")?.status).toBe("done");
  });
});
