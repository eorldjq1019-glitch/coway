import { z } from "zod";
import { FieldPath, Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import { CONSULTATIONS } from "./collections.js";
import { ymdKst } from "../../shared/kst.js";
import { checkLeadAccess } from "../leadAccessHelpers.js";
import { isPartnerApplication } from "../leadSourceMatch.js";
import { toConsentDate } from "./consentTime.js";

const TWO_YEARS_MS = 2 * 365 * 24 * 60 * 60 * 1000;
const ROUND_SIZE = 200;
export const MAX_LIST_ROUNDS = 5;
export const MAX_CSV_ROWS = 5000;
export const MAX_CSV_ROUNDS = 200;

export const consentCursorSchema = z
  .object({
    kind: z.enum(["ts", "str"]),
    v: z.string().min(1).max(64),
    id: z.string().trim().min(1).max(128),
  })
  .refine((c) => c.kind !== "ts" || z.string().datetime().safeParse(c.v).success, {
    message: "커서 시각 형식이 올바르지 않습니다.",
  });
export type ConsentCursor = z.infer<typeof consentCursorSchema>;

export function kstDateTime(val: unknown): string {
  const d = toConsentDate(val);
  if (!d) return "";
  const time = d.toLocaleTimeString("ko-KR", { timeZone: "Asia/Seoul", hour12: false, hour: "2-digit", minute: "2-digit", second: "2-digit" });
  return `${ymdKst(d)} ${time}`;
}

export function isOlderThanTwoYears(val: unknown): boolean {
  const d = toConsentDate(val);
  return d !== null && Date.now() - d.getTime() >= TWO_YEARS_MS;
}

function toCursor(id: string, consentAt: unknown): ConsentCursor {
  if (typeof consentAt === "string") return { kind: "str", v: consentAt, id };
  const d = toConsentDate(consentAt);
  return { kind: "ts", v: (d ?? new Date(0)).toISOString(), id };
}

export interface ScanOpts {
  source: "all" | "customer" | "partner";
  needsRenewal?: boolean;
  cursor?: ConsentCursor | null;
  /** 통과 행이 이 수에 닿으면 그 문서에서 즉시 멈춘다. */
  limit: number;
  maxRounds: number;
  /** 지정 시 이 ids 만(출처·재동의 필터 무시). */
  ids?: Set<string>;
  /** 지정 시 지점 격리 적용(마스터 계정은 전체). */
  accessUser?: { role?: string } | null;
}

export interface ScanResult {
  rows: any[];
  nextCursor: ConsentCursor | null;
  hasMore: boolean;
  scanned: number;
}

function passes(d: any, o: ScanOpts): boolean {
  if (d.marketingOptOutAt || d.isPurged) return false;
  if (o.ids) return o.ids.has(d.id);
  if (o.accessUser !== undefined) {
    const isMaster = o.accessUser?.role === "president" || o.accessUser?.role === "super_admin";
    if (!isMaster && !checkLeadAccess(o.accessUser as never, d)) return false;
  }
  if (o.source === "customer" && isPartnerApplication(d)) return false;
  if (o.source === "partner" && !isPartnerApplication(d)) return false;
  if (o.needsRenewal === true && !isOlderThanTwoYears(d.marketingConsentAt)) return false;
  return true;
}

/** 문서를 순서대로 하나씩 거르며 통과 행을 모은다. 정렬은 쿼리 방향 그대로(재동의 필터 asc, 기본 desc). */
export async function scanConsents(o: ScanOpts): Promise<ScanResult> {
  const dir = o.needsRenewal === true ? "asc" : "desc";
  const rows: any[] = [];
  let cursor = o.cursor ?? null;
  let scanned = 0;
  for (let round = 0; round < o.maxRounds; round++) {
    let q: FirebaseFirestore.Query = firestore
      .collection(CONSULTATIONS)
      .where("marketingConsentAt", "!=", null)
      .orderBy("marketingConsentAt", dir)
      .orderBy(FieldPath.documentId(), dir);
    if (cursor) q = q.startAfter(cursor.kind === "ts" ? Timestamp.fromDate(new Date(cursor.v)) : cursor.v, cursor.id);
    const docs = (await q.limit(ROUND_SIZE).get()).docs;
    for (let i = 0; i < docs.length; i++) {
      scanned++;
      const item = { id: docs[i].id, ...docs[i].data() } as any;
      if (!passes(item, o)) continue;
      rows.push(item);
      if (rows.length >= o.limit) {
        const more = i < docs.length - 1 || docs.length === ROUND_SIZE;
        return { rows, nextCursor: more ? toCursor(item.id, item.marketingConsentAt) : null, hasMore: more, scanned };
      }
    }
    if (docs.length < ROUND_SIZE) return { rows, nextCursor: null, hasMore: false, scanned };
    const last = docs[docs.length - 1];
    cursor = toCursor(last.id, last.data().marketingConsentAt);
  }
  return { rows, nextCursor: cursor, hasMore: true, scanned };
}
