import { FieldPath } from "firebase-admin/firestore";
import { BLOCKING_STATUSES, type InboxReplayPort, type ReplayRow } from "./types.js";
import { compareReplayRowOrder } from "./select.js";

export interface ResolveBlockedPriorArgs {
  id: string;
  resolution: "resolved" | "superseded";
  actor: string;
  note?: string;
}

export function validateResolveInput(args: ResolveBlockedPriorArgs): {
  id: string;
  resolution: "resolved" | "superseded";
  actor: string;
  note?: string;
} {
  const { id, resolution, actor, note } = args;
  if (typeof id !== "string" || id.trim().length === 0) {
    throw new Error("id must be a non-empty string");
  }
  if (resolution !== "resolved" && resolution !== "superseded") {
    throw new Error(`Invalid resolution: ${resolution}`);
  }
  if (typeof actor !== "string" || actor.trim().length === 0) {
    throw new Error("actor must be non-empty string");
  }
  if (note !== undefined && note !== null) {
    if (typeof note !== "string" || note.length > 500) {
      throw new Error("note must be a string up to 500 characters");
    }
  }
  return {
    id: id.trim(),
    resolution,
    actor: actor.trim(),
    note: note ? note.trim() : undefined,
  };
}

export async function resolveBlockedPrior(
  port: InboxReplayPort,
  args: ResolveBlockedPriorArgs
): Promise<{ released: string[] }> {
  const valid = validateResolveInput(args);
  return port.resolve(valid);
}

export const RESOLVE_BATCH = 400;
const OPEN_ALL = ["pending", "processing", "blocked_by_prior", ...Array.from(BLOCKING_STATUSES)];

// 읽기만 한다(쓰기 전). 해결 대상 다음의 blocked_by_prior 건을 '다음 미종결 차단 건' 직전까지만 고르고,
// 해결 뒤 머리가 될 가장 앞 미종결 건을 찾는다. 해결 대상보다 앞에 차단 건이 남아 있으면 아무것도 풀지 않는다.
export async function planResolveBatch(
  tx: any, col: any,
  a: { targetId: string; id: string; row: ReplayRow; cursor: any[]; parse: (d: any) => ReplayRow },
): Promise<{ rel: any[]; more: boolean; nextOpen: any }> {
  const byOrder = (q: any) => q.orderBy("receivedAt").orderBy(FieldPath.documentId());
  const inTarget = () => col.where("targetKey", "==", a.targetId); // 논리 대상 키(대상 id ?? 자기 id)로 — 대상 열이 빈 행도 포함
  const blocker = (await tx.get(byOrder(inTarget().where("status", "in", [...Array.from(BLOCKING_STATUSES)])).limit(2))).docs.find((d: any) => d.id !== a.id);
  const boundary = blocker ? a.parse(blocker.data()) : null;
  let rel: any[] = [], rawCount = 0;
  if (!boundary || compareReplayRowOrder(boundary, a.row) > 0) {
    const rq = await tx.get(byOrder(inTarget().where("status", "==", "blocked_by_prior")).startAfter(...a.cursor).limit(RESOLVE_BATCH));
    rawCount = rq.docs.length;
    rel = rq.docs.filter((d: any) => !boundary || compareReplayRowOrder(a.parse(d.data()), boundary) < 0);
  }
  const open = await tx.get(byOrder(inTarget().where("status", "in", OPEN_ALL)).limit(2));
  return { rel, more: rawCount === RESOLVE_BATCH && rel.length === rawCount, nextOpen: open.docs.find((d: any) => d.id !== a.id) ?? null };
}
