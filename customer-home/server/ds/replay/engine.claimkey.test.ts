import { describe, it, expect, vi } from "vitest";
import { ReplayEngine } from "./engine.js";
import { createMemoryInboxReplayPort } from "./testkit.js";
import { createAlertPort } from "./alert.js";
import { type FencedRunner, type ReplayRow } from "./types.js";

describe("ds.replay.engine claim 대상 키", () => {
  it("저장된 targetKey 가 있으면 그것으로 claim 한다(targetId 재계산 금지)", async () => {
    const kit = createMemoryInboxReplayPort();
    const row: ReplayRow = {
      id: "r1", kind: "lead", targetId: "OLD", targetKey: "NEW", receivedAtUs: 1000, status: "pending",
      attempts: 0, claims: 0, leaseGen: 0, leaseOwner: null, leaseUntilUs: null, nextAttemptAtUs: null,
      payloadEnc: "enc", refRaw: null, verified: true,
    };
    const claim = vi.fn(async () => ({ kind: "lost" as const }));
    const port = { ...kit.port, listReplayable: async () => [row], claim };
    const runner: FencedRunner = { store: "firestore", run: vi.fn() as any };
    const engine = new ReplayEngine({
      port, fenced: runner, targetStore: "firestore", handlers: [], alert: createAlertPort(),
      readControl: async () => ({ n: 1, primary: "firestore", open: true, frozenAtUs: null, protocol: 1, rehearsal: null, switching: false }),
    });
    await engine.runCycle();
    expect(claim).toHaveBeenCalledWith(expect.objectContaining({ id: "r1", targetId: "NEW" }));
  });
});
