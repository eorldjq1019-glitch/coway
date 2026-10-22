import { describe, it, expect } from "vitest";
import { resolveBlockedPrior } from "./resolve.js";
import { createMemoryInboxReplayPort, createFakeOptimisticFsDb } from "./testkit.js";
import { createInboxReplayFs } from "./inboxReplayFs.js";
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

  it("resolve 상한: 차단 451건 -> 전부 재개 및 감사 기록 수 = 트랜잭션 수", async () => {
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

    const res = await resolveBlockedPrior(kit.port, { id: "blk-big", resolution: "resolved", actor: "admin" });
    expect(res.released.length).toBe(451);
    expect(kit.audits.length).toBe(2);
    expect(kit.store.get("blk-big")?.status).toBe("resolved");
  });
});

describe("ds.replay.resolve (Firestore 어댑터) — head 첫 읽기·차단 경계", () => {
  const seed = (store: Map<string, any>, id: string, target: string, status: string, ms: number) => {
    store.set(`dsInbox/${id}`, { data: { id, kind: "lead", targetId: target, targetKey: target, status, claims: 0, leaseGen: 0, receivedAt: new Date(ms).toISOString() }, version: 1 });
  };

  it("R3: resolve 의 모든 분할 트랜잭션은 dsInboxHead 를 첫 읽기로 한다", async () => {
    const fake = createFakeOptimisticFsDb(100_000_000);
    fake.strictHeadFirst = true;
    seed(fake.store, "r3-head", "T-R3", "conflict", 1000);
    fake.store.set("dsInboxHead/T-R3", { data: { headId: "r3-head", headReceivedAt: new Date(1000).toISOString(), headStatus: "conflict", openCount: 402 }, version: 1 });
    for (let i = 1; i <= 401; i++) seed(fake.store, `r3-${String(i).padStart(3, "0")}`, "T-R3", "blocked_by_prior", 2000 + i);
    const res = await createInboxReplayFs(fake.db).resolve({ id: "r3-head", resolution: "resolved", actor: "admin" });
    expect(res.released.length).toBe(401);
    expect(fake.firstGets.length).toBe(2);
    expect(fake.firstGets.every((p) => p === "dsInboxHead/T-R3")).toBe(true);
  });

  it("R4: A1 conflict, A2 failed, B blocked -> A1 해결 뒤 A2·B 그대로·head=A2, A2 해결 뒤 B pending·head=B", async () => {
    const { db, store } = createFakeOptimisticFsDb(100_000_000);
    seed(store, "A1", "T-R4", "conflict", 1000);
    seed(store, "A2", "T-R4", "failed", 2000);
    seed(store, "B", "T-R4", "blocked_by_prior", 3000);
    store.set("dsInboxHead/T-R4", { data: { headId: "A1", headReceivedAt: new Date(1000).toISOString(), headStatus: "conflict", openCount: 3 }, version: 1 });
    const port = createInboxReplayFs(db);
    const r1 = await port.resolve({ id: "A1", resolution: "resolved", actor: "admin" });
    expect(r1.released).toEqual([]);
    expect(store.get("dsInbox/A2")?.data.status).toBe("failed");
    expect(store.get("dsInbox/B")?.data.status).toBe("blocked_by_prior");
    expect(store.get("dsInboxHead/T-R4")?.data.headId).toBe("A2");
    const r2 = await port.resolve({ id: "A2", resolution: "resolved", actor: "admin" });
    expect(r2.released).toEqual(["B"]);
    expect(store.get("dsInbox/B")?.data.status).toBe("pending");
    expect(store.get("dsInboxHead/T-R4")?.data.headId).toBe("B");
  });
});