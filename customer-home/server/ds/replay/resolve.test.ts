import { describe, it, expect } from "vitest";
import { resolveBlockedPrior } from "./resolve.js";
import { createMemoryInboxReplayPort } from "./testkit.js";
import { ReplayNotBlockingError, ReplayResolveTooLargeError } from "./types.js";

describe("ds.replay.resolve (단위) — 입력 검증 및 감사 규격", () => {
  it("입력 검증: actor 빈 문자열/공백 throws, resolution 범위 밖 throws, note 500자 초과 throws", async () => {
    const { port } = createMemoryInboxReplayPort(1000);

    await expect(
      resolveBlockedPrior(port, { id: "1", resolution: "resolved", actor: "" })
    ).rejects.toThrow();

    await expect(
      resolveBlockedPrior(port, { id: "1", resolution: "resolved", actor: "   " })
    ).rejects.toThrow();

    await expect(
      resolveBlockedPrior(port, { id: "1", resolution: "bogus" as any, actor: "admin" })
    ).rejects.toThrow();

    await expect(
      resolveBlockedPrior(port, { id: "1", resolution: "resolved", actor: "admin", note: "x".repeat(501) })
    ).rejects.toThrow();
  });

  it("resolve 성공: 전이 및 감사 필드 전수 검증 (저장소 시각 at 일치)", async () => {
    const kit = createMemoryInboxReplayPort(5000);
    kit.store.set("blk-1", {
      id: "blk-1",
      kind: "lead",
      targetId: "T1",
      receivedAtUs: 1000,
      status: "conflict",
      attempts: 1,
      claims: 0,
      leaseGen: 1,
      leaseOwner: null,
      leaseUntilUs: null,
      nextAttemptAtUs: null,
      payloadEnc: "enc",
      refRaw: null,
      verified: true,
    });
    kit.store.set("wait-1", {
      id: "wait-1",
      kind: "lead",
      targetId: "T1",
      receivedAtUs: 2000,
      status: "blocked_by_prior",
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

    const res = await resolveBlockedPrior(kit.port, {
      id: "blk-1",
      resolution: "resolved",
      actor: "sec-admin",
      note: "verified ok",
    });

    expect(res.released).toEqual(["wait-1"]);
    expect(kit.store.get("blk-1")?.status).toBe("resolved");
    expect(kit.store.get("wait-1")?.status).toBe("pending");

    expect(kit.audits.length).toBe(1);
    const audit = kit.audits[0];
    expect(audit.inboxId).toBe("blk-1");
    expect(audit.actor).toBe("sec-admin");
    expect(audit.note).toBe("verified ok");
    expect(audit.fromStatus).toBe("conflict");
    expect(audit.toStatus).toBe("resolved");
    expect(audit.releasedIds).toEqual(["wait-1"]);
    expect(audit.at).toBe(5000); // 저장소 시각
  });

  it("차단 상태가 아닌 행 resolve 시도: ReplayNotBlockingError 및 감사 0건", async () => {
    const kit = createMemoryInboxReplayPort(5000);
    kit.store.set("p-1", {
      id: "p-1",
      kind: "lead",
      targetId: "T1",
      receivedAtUs: 1000,
      status: "pending",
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

    await expect(
      resolveBlockedPrior(kit.port, { id: "p-1", resolution: "resolved", actor: "admin" })
    ).rejects.toThrow(ReplayNotBlockingError);

    expect(kit.audits.length).toBe(0);
  });

  it("450개 초과 blocked_by_prior 존재 시: ReplayResolveTooLargeError 및 쓰기 0건", async () => {
    const kit = createMemoryInboxReplayPort(5000);
    kit.store.set("blk-big", {
      id: "blk-big",
      kind: "lead",
      targetId: "T-MASS",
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

    for (let i = 0; i < 451; i++) {
      kit.store.set(`blk-${i}`, {
        id: `blk-${i}`,
        kind: "lead",
        targetId: "T-MASS",
        receivedAtUs: 2000 + i,
        status: "blocked_by_prior",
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
    }

    await expect(
      resolveBlockedPrior(kit.port, { id: "blk-big", resolution: "resolved", actor: "admin" })
    ).rejects.toThrow(ReplayResolveTooLargeError);

    expect(kit.audits.length).toBe(0);
    expect(kit.store.get("blk-big")?.status).toBe("conflict");
  });
});
