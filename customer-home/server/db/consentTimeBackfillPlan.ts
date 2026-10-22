import { FieldPath, type Firestore, type DocumentSnapshot } from "firebase-admin/firestore";
import { toConsentDate } from "./consentTime.js";
import { CONSULTATIONS } from "./collections.js";

export const CONSENT_TIME_FIELDS = ["marketingConsentAt", "marketingOptOutAt", "updatedAt"] as const;
export type ConsentTimeField = (typeof CONSENT_TIME_FIELDS)[number];
export type SkipReason = "date-only" | "no-offset" | "unparseable";
export interface PlanFixResult { updates: Record<string, Date>; skipped: { field: string; reason: SkipReason }[]; }

export function planConsentTimeFix(data: Record<string, unknown>): PlanFixResult {
  const updates: Record<string, Date> = {}, skipped: { field: string; reason: SkipReason }[] = [];
  for (const field of CONSENT_TIME_FIELDS) {
    const raw = data[field];
    if (typeof raw !== "string") continue;
    const t = raw.trim();
    if (!t) { skipped.push({ field, reason: "unparseable" }); continue; }
    if (/^\d{4}-\d{2}-\d{2}$/.test(t)) { skipped.push({ field, reason: "date-only" }); continue; }
    if (!/(?:Z|[+-]\d{2}:\d{2})$/.test(t)) { skipped.push({ field, reason: "no-offset" }); continue; }
    const d = toConsentDate(t);
    if (!d) skipped.push({ field, reason: "unparseable" });
    else updates[field] = d;
  }
  return { updates, skipped };
}

export interface RunBackfillOptions { apply: boolean; confirm?: number; limit?: number; page: number; log: (s: string) => void; }
export interface RunBackfillResult {
  scanned: number; planned: number; skipped: { "date-only": number; "no-offset": number; unparseable: number };
  skippedIds: string[]; written: number; conflicts: number;
}

export async function runConsentTimeBackfill(firestore: Firestore, opts: RunBackfillOptions): Promise<RunBackfillResult> {
  const result: RunBackfillResult = { scanned: 0, planned: 0, skipped: { "date-only": 0, "no-offset": 0, unparseable: 0 }, skippedIds: [], written: 0, conflicts: 0 };
  const plannedItems: { ref: FirebaseFirestore.DocumentReference; updateTime?: FirebaseFirestore.Timestamp; updates: Record<string, Date> }[] = [];
  let lastDoc: DocumentSnapshot | undefined, hasMore = true;

  while (hasMore) {
    let query = firestore.collection(CONSULTATIONS).orderBy(FieldPath.documentId()).limit(opts.page);
    if (lastDoc) query = query.startAfter(lastDoc);
    const snap = await query.get();
    if (snap.empty) break;

    for (const doc of snap.docs) {
      result.scanned++;
      const fix = planConsentTimeFix((doc.data() as Record<string, unknown>) ?? {});
      for (const s of fix.skipped) result.skipped[s.reason]++;
      if (fix.skipped.length > 0 && result.skippedIds.length < 50 && !result.skippedIds.includes(doc.id)) {
        result.skippedIds.push(doc.id);
      }
      if (Object.keys(fix.updates).length > 0) {
        plannedItems.push({ ref: doc.ref, updateTime: doc.updateTime, updates: fix.updates });
      }
      if (opts.limit !== undefined && result.scanned >= opts.limit) { hasMore = false; break; }
    }
    if (snap.docs.length < opts.page) break;
    const nextLast = snap.docs[snap.docs.length - 1];
    if (!nextLast) break;
    lastDoc = nextLast;
  }

  result.planned = plannedItems.length;
  opts.log(`[계획] scanned: ${result.scanned}, planned: ${result.planned}`);
  if (!opts.apply) return result;

  if (opts.confirm !== result.planned) {
    throw new Error(`확인 건수 불일치: 예정 ${result.planned}건, --confirm ${opts.confirm ?? ""}`.trim());
  }

  for (const item of plannedItems) {
    try {
      await item.ref.update(item.updates, { lastUpdateTime: item.updateTime });
      result.written++;
    } catch (err: unknown) {
      const errObj = typeof err === "object" && err !== null ? (err as Record<string, unknown>) : {};
      const code = errObj.code, msg = typeof errObj.message === "string" ? errObj.message : String(err);
      const isConflict = code === 9 || code === "9" || code === "FAILED_PRECONDITION" || msg.includes("FAILED_PRECONDITION");
      if (isConflict) result.conflicts++;
      else throw err;
    }
  }
  return result;
}

export interface BackfillCliArgs { apply: boolean; project?: string; confirm?: number; limit?: number; page: number; help?: boolean; }

export function parseBackfillArgs(argv: string[]): { ok: true; args: BackfillCliArgs } | { ok: false; error: string } {
  const seen = new Set<string>();
  let apply = false, project: string | undefined, confirm: number | undefined, limit: number | undefined, page = 200, help = false;
  const intRe = /^[1-9]\d*$/;

  for (let i = 0; i < argv.length; i++) {
    const flag = argv[i];
    if (seen.has(flag)) return { ok: false, error: `중복 플래그: ${flag}` };
    seen.add(flag);

    if (flag === "--help" || flag === "-h") { help = true; }
    else if (flag === "--apply") { apply = true; }
    else if (flag === "--project") {
      if (i + 1 >= argv.length || argv[i + 1].startsWith("-")) return { ok: false, error: "--project 값 누락" };
      const val = argv[++i].trim();
      if (!val) return { ok: false, error: "--project 값 비어있음" };
      project = val;
    } else if (flag === "--confirm" || flag === "--limit" || flag === "--page") {
      if (i + 1 >= argv.length) return { ok: false, error: `${flag} 값 누락` };
      const val = argv[++i];
      if (!intRe.test(val)) return { ok: false, error: `${flag} 값은 양의 정수여야 함: ${val}` };
      const n = Number(val);
      if (flag === "--confirm") confirm = n;
      else if (flag === "--limit") limit = n;
      else {
        if (n < 1 || n > 400) return { ok: false, error: `--page 값은 1~400 사이여야 함: ${val}` };
        page = n;
      }
    } else {
      return { ok: false, error: `알 수 없는 플래그: ${flag}` };
    }
  }

  if (apply && (!project || confirm === undefined)) {
    return { ok: false, error: "--apply 옵션에는 --project 와 --confirm 이 필수입니다." };
  }
  return { ok: true, args: { apply, project, confirm, limit, page, help } };
}

export interface TargetProjectInput { cli?: string; saProjectId?: string; envProjectId?: string; apply?: boolean; isApply?: boolean; }

export function resolveTargetProject(input: TargetProjectInput): { ok: true; projectId: string } | { ok: false; error: string } {
  const envPid = (input.envProjectId ?? "").trim(), saPid = (input.saProjectId ?? "").trim(), target = envPid || saPid;
  if (!target) return { ok: false, error: "대상 프로젝트 ID를 확인할 수 없습니다." };

  const isApply = Boolean(input.apply ?? input.isApply);
  const cliPid = (input.cli ?? "").trim();
  if (isApply && !cliPid) return { ok: false, error: "apply 모드에서는 --project <ID> 가 필수입니다." };

  if (cliPid) {
    if (cliPid !== target) return { ok: false, error: `CLI 프로젝트(${cliPid})와 대상 프로젝트(${target}) 불일치` };
    if (saPid && cliPid !== saPid) return { ok: false, error: `CLI 프로젝트(${cliPid})와 서비스 계정 프로젝트(${saPid}) 불일치` };
  }
  return { ok: true, projectId: target };
}
