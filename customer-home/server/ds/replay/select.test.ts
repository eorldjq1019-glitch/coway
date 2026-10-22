import { describe, it, expect } from "vitest";
import {
  selectReplayable,
  decideClaim,
  supersedeDecision,
  releasableAfterResolve,
  compareReplayRowOrder,
} from "./select.js";
import { type ReplayRow } from "./types.js";

function makeRow(partial: Partial<ReplayRow> & { id: string }): ReplayRow {
  return {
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
  };
}

describe("ds.replay.select (단위)", () => {
  it("selectReplayable: 상태별 필터링, 정렬, limit 검증", () => {
    const nowUs = 5000;
    const rows: ReplayRow[] = [
      makeRow({ id: "p-valid", status: "pending", receivedAtUs: 100 }),
      makeRow({ id: "p-future", status: "pending", nextAttemptAtUs: 5001, receivedAtUs: 200 }),
      makeRow({ id: "p-now", status: "pending", nextAttemptAtUs: 5000, receivedAtUs: 300 }),
      makeRow({ id: "proc-expired", status: "processing", leaseUntilUs: 4999, receivedAtUs: 400 }),
      makeRow({ id: "proc-active", status: "processing", leaseUntilUs: 5000, receivedAtUs: 500 }),
      makeRow({ id: "proc-future", status: "processing", leaseUntilUs: 5001, receivedAtUs: 600 }),
      makeRow({ id: "done", status: "done", receivedAtUs: 50 }),
      makeRow({ id: "superseded", status: "superseded", receivedAtUs: 60 }),
      makeRow({ id: "failed", status: "failed", receivedAtUs: 70 }),
      makeRow({ id: "poison", status: "poison", receivedAtUs: 80 }),
      makeRow({ id: "blocked", status: "blocked_by_prior", receivedAtUs: 90 }),
      makeRow({ id: "conflict", status: "conflict", receivedAtUs: 95 }),
      makeRow({ id: "rejected", status: "rejected", receivedAtUs: 96 }),
      makeRow({ id: "resolved", status: "resolved", receivedAtUs: 97 }),
    ];

    const res = selectReplayable(rows, nowUs, 50);
    const ids = res.map((r) => r.id);
    expect(ids).toEqual(["p-valid", "p-now", "proc-expired"]);

    // limit 경계: 49, 50, 51
    const manyRows: ReplayRow[] = Array.from({ length: 60 }, (_, i) =>
      makeRow({ id: `row-${String(i).padStart(2, "0")}`, status: "pending", receivedAtUs: i * 10 })
    );
    expect(selectReplayable(manyRows, nowUs, 49).length).toBe(49);
    expect(selectReplayable(manyRows, nowUs, 50).length).toBe(50);
    expect(selectReplayable(manyRows, nowUs, 51).length).toBe(51);

    // limit 오류 케이스
    expect(() => selectReplayable(rows, nowUs, 0)).toThrow();
    expect(() => selectReplayable(rows, nowUs, -1)).toThrow();
    expect(() => selectReplayable(rows, nowUs, 1.5)).toThrow();
    expect(() => selectReplayable(rows, nowUs, NaN)).toThrow();
  });

  it("decideClaim: 판정 순서 ①~⑤ 전 조합", () => {
    const nowUs = 1000;

    // ① claim 불가 조건 -> lost
    const notEligible = makeRow({ id: "1", status: "done" });
    expect(decideClaim(notEligible, [], nowUs)).toEqual({ kind: "lost" });

    // ② targetId 있음, 앞 건에 BLOCKING -> prior_blocking
    const targetRow = makeRow({ id: "b", targetId: "T1", receivedAtUs: 200 });
    const blockingPrior = makeRow({ id: "a", targetId: "T1", receivedAtUs: 100, status: "conflict" });
    const openPrior = makeRow({ id: "a2", targetId: "T1", receivedAtUs: 150, status: "pending" });
    // BLOCKING과 OPEN이 함께 있을 때 -> prior_blocking 우선
    expect(decideClaim(targetRow, [blockingPrior, openPrior], nowUs)).toEqual({ kind: "prior_blocking" });

    // ③ 앞 건에 OPEN 만 있음 (유효 lease processing 포함) -> prior_open
    expect(decideClaim(targetRow, [openPrior], nowUs)).toEqual({ kind: "prior_open" });
    const procPrior = makeRow({ id: "a3", targetId: "T1", receivedAtUs: 120, status: "processing", leaseUntilUs: 2000 });
    expect(decideClaim(targetRow, [procPrior], nowUs)).toEqual({ kind: "prior_open" });

    // targetId null 행도 대상 = 자기 id — 같은 대상(nt)의 더 이른 차단 건이 있으면 막힌다(호출부가 같은 대상 앞 건만 넘긴다)
    const noTargetRow = makeRow({ id: "nt", targetId: null, receivedAtUs: 200 });
    const ntPrior = makeRow({ id: "nt-early", targetId: "nt", receivedAtUs: 100, status: "conflict" });
    expect(decideClaim(noTargetRow, [ntPrior], nowUs)).toEqual({ kind: "prior_blocking" });

    // ④ claims 4 -> claimed, claims 5 -> poison
    const rowClaims4 = makeRow({ id: "c4", claims: 4 });
    expect(decideClaim(rowClaims4, [], nowUs)).toEqual({ kind: "claimed" });
    const rowClaims5 = makeRow({ id: "c5", claims: 5 });
    expect(decideClaim(rowClaims5, [], nowUs)).toEqual({ kind: "poison" });

    // 앞 건이 있고 claims 5 -> 앞 건 판정이 먼저!
    const rowBoth = makeRow({ id: "both", targetId: "T1", claims: 5, receivedAtUs: 200 });
    expect(decideClaim(rowBoth, [blockingPrior], nowUs)).toEqual({ kind: "prior_blocking" });
    expect(decideClaim(rowBoth, [openPrior], nowUs)).toEqual({ kind: "prior_open" });
  });

  it("supersedeDecision: lastCustomerActionAtUs 검증", () => {
    const row = makeRow({ id: "r1", receivedAtUs: 1000 });
    expect(supersedeDecision(row, null)).toBe(false);
    expect(supersedeDecision(row, 999)).toBe(false);
    expect(supersedeDecision(row, 1000)).toBe(true); // 같으면 포함
    expect(supersedeDecision(row, 1001)).toBe(true);
  });

  it("releasableAfterResolve: 다중 차단 행 순차 해제 검증", () => {
    const A1 = makeRow({ id: "A1", targetId: "T", receivedAtUs: 10, status: "conflict" });
    const A2 = makeRow({ id: "A2", targetId: "T", receivedAtUs: 20, status: "failed" });
    const B = makeRow({ id: "B", targetId: "T", receivedAtUs: 30, status: "blocked_by_prior" });

    // A1 만 resolve 되었을 때: A2 가 여전히 failed(차단) 이므로 B는 풀리지 않음
    const resolvedA1 = { ...A1, status: "resolved" as const };
    expect(releasableAfterResolve(resolvedA1, [resolvedA1, A2, B])).toEqual([]);

    // A2 도 resolve 되었을 때: B 가 풀림
    const resolvedA2 = { ...A2, status: "resolved" as const };
    expect(releasableAfterResolve(resolvedA2, [resolvedA1, resolvedA2, B])).toEqual(["B"]);
  });

  it("R7b: compareReplayRowOrder 는 초 → 나노초(마이크로초 아래 포함) → id 순", () => {
    const r = (receivedAtUs: number, receivedAtNs: number, id: string) => ({ receivedAtUs, receivedAtNs, id });
    expect(compareReplayRowOrder(r(1_000_000, 100, "z"), r(1_000_000, 900, "a"))).toBeLessThan(0);
    expect(compareReplayRowOrder(r(1_000_000, 5, "a"), r(1_000_000, 5, "z"))).toBeLessThan(0);
    expect(compareReplayRowOrder(r(2_000_000, 0, "a"), r(1_999_999, 999, "a"))).toBeGreaterThan(0);
  });
});
