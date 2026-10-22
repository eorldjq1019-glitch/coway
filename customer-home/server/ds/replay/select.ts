import { FieldPath } from "firebase-admin/firestore";
import { compareReceived } from "../inboxFs.js";
import {
  type ReplayRow,
  type ClaimResult,
  BLOCKING_STATUSES,
  OPEN_STATUSES,
} from "./types.js";

const recvKey = (r: { receivedAtUs: number; receivedAtNs?: number; id: string }) => ({
  seconds: Math.floor(r.receivedAtUs / 1_000_000),
  nanoseconds: (r.receivedAtUs % 1_000_000) * 1000 + (r.receivedAtNs ?? 0),
  id: r.id,
});

export function compareReplayRowOrder(
  a: { receivedAtUs: number; receivedAtNs?: number; id: string },
  b: { receivedAtUs: number; receivedAtNs?: number; id: string }
): number {
  return compareReceived(recvKey(a), recvKey(b));
}

export function isEligibleReplayable(row: ReplayRow, nowUs: number): boolean {
  if (row.status === "pending") {
    return row.nextAttemptAtUs === null || row.nextAttemptAtUs <= nowUs;
  }
  if (row.status === "processing") {
    return row.leaseUntilUs !== null && row.leaseUntilUs < nowUs;
  }
  return false;
}

export function selectReplayable(
  rows: ReplayRow[],
  nowUs: number,
  limit: number
): ReplayRow[] {
  if (
    typeof limit !== "number" ||
    !Number.isInteger(limit) ||
    Number.isNaN(limit) ||
    limit <= 0
  ) {
    throw new Error(`limit must be positive integer (got ${limit})`);
  }

  const eligible = rows.filter((r) => isEligibleReplayable(r, nowUs));
  eligible.sort(compareReplayRowOrder);
  return eligible.slice(0, limit);
}

export type PureClaimDecision =
  | { kind: "lost" }
  | { kind: "prior_blocking" }
  | { kind: "prior_open" }
  | { kind: "poison" }
  | { kind: "claimed" };

export function decideClaim(
  row: ReplayRow,
  priorRows: ReplayRow[],
  nowUs: number
): PureClaimDecision {
  // ① 이 행이 claim 가능 조건이 아님 -> lost
  if (!isEligibleReplayable(row, nowUs)) {
    return { kind: "lost" };
  }

  // targetId 가 있으면 앞 건 순서 검증
  if (row.targetId !== null) {
    const strictlyPriors = priorRows.filter(
      (p) => p.id !== row.id && compareReplayRowOrder(p, row) < 0
    );

    // ② 앞 건에 BLOCKING 존재 -> prior_blocking
    const hasBlocking = strictlyPriors.some((p) => BLOCKING_STATUSES.has(p.status));
    if (hasBlocking) {
      return { kind: "prior_blocking" };
    }

    // ③ 앞 건에 OPEN 존재 -> prior_open
    const hasOpen = strictlyPriors.some((p) => OPEN_STATUSES.has(p.status));
    if (hasOpen) {
      return { kind: "prior_open" };
    }
  }

  // ④ claims >= 5 -> poison
  if (row.claims >= 5) {
    return { kind: "poison" };
  }

  // ⑤ 정상 claim
  return { kind: "claimed" };
}

export function supersedeDecision(
  row: ReplayRow,
  lastCustomerActionAtUs: number | null
): boolean {
  if (lastCustomerActionAtUs === null || lastCustomerActionAtUs === undefined) {
    return false;
  }
  return lastCustomerActionAtUs >= row.receivedAtUs;
}

export function releasableAfterResolve(
  resolvedRow: ReplayRow,
  allRowsForTarget: ReplayRow[]
): string[] {
  const sorted = [...allRowsForTarget].sort(compareReplayRowOrder);

  // resolvedRow 이전의 앞 건들 중 여전히 BLOCKING 인 행이 남아있으면 후속 행 해제 불가
  const earlierRows = sorted.filter(
    (r) => r.id !== resolvedRow.id && compareReplayRowOrder(r, resolvedRow) < 0
  );
  if (earlierRows.some((r) => BLOCKING_STATUSES.has(r.status))) {
    return [];
  }

  const laterRows = sorted.filter(
    (r) => r.id !== resolvedRow.id && compareReplayRowOrder(resolvedRow, r) < 0
  );

  const releasable: string[] = [];
  for (const r of laterRows) {
    if (BLOCKING_STATUSES.has(r.status)) {
      break; // 새로운 차단 행 발견 시 그 뒤 행들은 계속 차단
    }
    if (r.status === "blocked_by_prior") {
      releasable.push(r.id);
    }
  }

  return releasable;
}

const PAGE = 50;

// 한 상태의 행을 (receivedAt, id) 순으로 페이지 커서로 끝까지 읽는다 — 호출자는 필요한 만큼만 당긴다.
export async function* pageRows(col: any, status: string, parse: (d: any) => ReplayRow, keep: (r: ReplayRow) => boolean): AsyncGenerator<ReplayRow> {
  let cursor: any[] | null = null;
  for (;;) {
    let q = col.where("status", "==", status).orderBy("receivedAt").orderBy(FieldPath.documentId()).limit(PAGE);
    if (cursor) q = q.startAfter(...cursor);
    const snap = await q.get();
    for (const doc of snap.docs) {
      cursor = [doc.data().receivedAt, doc.id];
      const row = parse(doc.data());
      if (keep(row)) yield row;
    }
    if (snap.docs.length < PAGE) return;
  }
}
