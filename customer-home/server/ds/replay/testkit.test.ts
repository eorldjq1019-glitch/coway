import { describe, it, expect } from "vitest";
import { runInboxReplayPortContract, type PortHarness } from "./portContract.js";
import { createMemoryInboxReplayPort } from "./testkit.js";
import { type ReplayRow } from "./types.js";

runInboxReplayPortContract("MemoryInboxReplayPort", async () => {
  const kit = createMemoryInboxReplayPort(1000);
  const harness: PortHarness = {
    port: kit.port,
    async seedRow(partial: Partial<ReplayRow> & { id: string }) {
      kit.store.set(partial.id, {
        id: partial.id,
        kind: partial.kind ?? "lead",
        targetId: partial.targetId ?? null,
        receivedAtUs: partial.receivedAtUs ?? 1000,
        status: partial.status ?? "pending",
        attempts: partial.attempts ?? 0,
        claims: partial.claims ?? 0,
        leaseGen: partial.leaseGen ?? 0,
        leaseOwner: partial.leaseOwner ?? null,
        leaseUntilUs: partial.leaseUntilUs ?? null,
        nextAttemptAtUs: partial.nextAttemptAtUs ?? null,
        payloadEnc: partial.payloadEnc ?? "enc",
        refRaw: partial.refRaw ?? null,
        verified: partial.verified ?? true,
      });
    },
    advanceTimeUs(us: number) {
      kit.advance(us);
    },
    async getAuditCount() {
      return kit.audits.length;
    },
    async getLastAudit() {
      return kit.audits[kit.audits.length - 1];
    },
  };
  return harness;
});

describe("testkit 감사 실패 주입 및 롤백 검증", () => {
  it("감사 쓰기 실패 주입 시: 행 상태 변경 롤백", async () => {
    const kit = createMemoryInboxReplayPort(1000);
    kit.store.set("row-fail", {
      id: "row-fail",
      kind: "lead",
      targetId: "T1",
      receivedAtUs: 1000,
      status: "conflict",
      attempts: 0,
      claims: 0,
      leaseGen: 0,
      leaseOwner: null,
      leaseUntilUs: null,
      nextAttemptAtUs: null,
      payloadEnc: "enc",
      refRaw: null,
      verified: true,
    });

    kit.injectAuditFailure = true;

    await expect(
      kit.port.resolve({ id: "row-fail", resolution: "resolved", actor: "admin-x" })
    ).rejects.toThrow("INJECTED_AUDIT_FAILURE");

    // 상태가 롤백되어 여전히 conflict 유지
    expect(kit.store.get("row-fail")?.status).toBe("conflict");
    expect(kit.audits.length).toBe(0);
  });
});
