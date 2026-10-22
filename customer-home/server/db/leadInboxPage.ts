import { Timestamp } from "firebase-admin/firestore";
import { CONSULTATIONS } from "./collections.js";
import { listMyLeadDocs } from "./leadInbox.js";
import { checkLeadAccess, leadSourceChannel, toLeadListItem } from "../leadAccessHelpers.js";
import { isPartnerApplication, isHiddenFromCustomerLeads, sourceMatches } from "../leadSourceMatch.js";

export interface LeadInboxCursor { updatedAt: string; id: string; }
export interface FetchLeadInboxPageParams {
  baseQuery: any; cursor?: LeadInboxCursor | null; pageSize?: number; keep?: (doc: any) => boolean;
}
export interface FetchLeadInboxPageResult {
  docs: any[]; nextCursor: LeadInboxCursor | null; hasMore: boolean; scanCapped: boolean;
}

export function docUpdatedAtIso(doc: any): string {
  const d = typeof doc?.data === "function" ? doc.data() : doc, u = d?.updatedAt;
  if (u?.toDate) return u.toDate().toISOString();
  if (u?.toMillis) return new Date(u.toMillis()).toISOString();
  if (u instanceof Date) return u.toISOString();
  if (typeof u === "string" || typeof u === "number") {
    const dt = new Date(u);
    if (!isNaN(dt.getTime())) return dt.toISOString();
  }
  return new Date(0).toISOString();
}

export function toTimestamp(val: any): Timestamp {
  if (val instanceof Timestamp) return val;
  if (val?.toMillis) return Timestamp.fromMillis(val.toMillis());
  if (val?.toDate) return Timestamp.fromDate(val.toDate());
  if (val instanceof Date) return Timestamp.fromDate(val);
  if (typeof val === "string" || typeof val === "number") {
    const d = new Date(val);
    if (!isNaN(d.getTime())) return Timestamp.fromDate(d);
  }
  return Timestamp.fromMillis(0);
}

export function applyLeadFilters(q: any, input: any): any {
  if (input?.status === "unassigned") q = q.where("assignedToUserId", "==", null);
  else if (input?.status === "in_progress") q = q.where("leadStage", "in", ["qualified", "consulting", "quote_sent", "installation_review", "submitted-to-hq", "hq-review", "contract-sent", "install-scheduled"]);
  else if (input?.status === "agent_pending_confirmation") q = q.where("status", "==", "agent_pending_confirmation");
  if (input?.updatedAfter && !isNaN(new Date(input.updatedAfter).getTime())) q = q.where("updatedAt", ">", Timestamp.fromDate(new Date(input.updatedAfter)));
  return q;
}

export function buildLeadMemoryFilter(input: any, user?: any, checkAccess = false): (doc: any) => boolean {
  return (d: any) => {
    const data = typeof d?.data === "function" ? d.data() : d;
    if (data?.isPurged === true) return false;
    if (checkAccess && user) {
      const docForAccess = !data?.branchId && user?.branchId ? { ...data, branchId: user.branchId } : data;
      if (!checkLeadAccess(user, docForAccess)) return false;
    }
    if (input?.status) {
      if (input.status === "agent_pending_confirmation" && data?.status !== "agent_pending_confirmation") return false;
      if (input.status === "unassigned" && (data?.assigneeId || data?.assignedToUserId || data?.status === "agent_pending_confirmation")) return false;
      if (input.status === "in_progress") {
        const has = data?.assigneeId || data?.assignedToUserId;
        if (!has || data?.status === "agent_pending_confirmation" || data?.status === "completed" || data?.status === "cancelled") return false;
      } else if (input.status !== "agent_pending_confirmation" && input.status !== "unassigned") {
        if (data?.status !== input.status && data?.leadStage !== input.status) return false;
      }
    }
    if (input?.source === "partner") {
      if (!isPartnerApplication(d) || data?.isPurged === true || data?.status === "deleted") return false;
    } else if (input?.source) {
      if (isHiddenFromCustomerLeads(d) || !sourceMatches(leadSourceChannel(data?.source), input.source)) return false;
    } else if (isHiddenFromCustomerLeads(d)) return false;
    if (input?.marketingConsent && data?.marketingConsentAt == null) return false;
    return true;
  };
}

export async function getAgentPendingCount(firestore: any, scope: any, user: any): Promise<number | null> {
  if (scope.kind === "unassigned") return 0;
  const isPrivileged = user?.role === "president" || user?.role === "super_admin" || user?.role === "manager" || user?.role === "branch_manager";
  try {
    if (isPrivileged) {
      let q = firestore.collection(CONSULTATIONS).where("status", "==", "agent_pending_confirmation");
      if (scope.kind === "only") q = q.where("branchId", "==", scope.branchId);
      return (await q.count().get()).data().count;
    }
    if (!scope.branchId || !user?.openId) return null;
    const baseQ = firestore.collection(CONSULTATIONS).where("status", "==", "agent_pending_confirmation").where("branchId", "==", scope.branchId);
    const [snap1, snap2] = await Promise.all([
      baseQ.where("assignedToUserId", "==", null).count().get(),
      baseQ.where("assignedToUserId", "==", user.openId).count().get(),
    ]);
    return snap1.data().count + snap2.data().count;
  } catch {
    return isPrivileged ? 0 : null;
  }
}

export async function queryUnassignedLeads(firestore: any, input: any, keep: (d: any) => boolean, countPromise: Promise<number | null>) {
  const [snap1, snap2] = await Promise.all([
    applyLeadFilters(firestore.collection(CONSULTATIONS).where("branchId", "==", null), input).orderBy("updatedAt", "desc").limit(300).get(),
    applyLeadFilters(firestore.collection(CONSULTATIONS).where("branchId", "==", "unassigned"), input).orderBy("updatedAt", "desc").limit(300).get(),
  ]);
  const seen = new Set<string>();
  let rawDocs = [...snap1.docs, ...snap2.docs].filter((d) => (seen.has(d.id) ? false : (seen.add(d.id), true)));
  const parseT = (d: any) => d.data()?.updatedAt?.toMillis ? d.data().updatedAt.toMillis() : (d.data()?.updatedAt ? new Date(d.data().updatedAt).getTime() : 0);
  rawDocs.sort((a, b) => parseT(b) - parseT(a));
  const truncated = rawDocs.length >= 300;
  if (rawDocs.length > 300) rawDocs = rawDocs.slice(0, 300);
  return {
    items: rawDocs.filter(keep).map(toLeadListItem), timestamp: new Date().toISOString(),
    agentPendingCount: await countPromise, nextCursor: null, hasMore: false, truncated, scanCapped: false,
  };
}

export async function queryMyLeads(openId: string, scope: any, input: any, keep: (d: any) => boolean, countPromise: Promise<number | null>) {
  let rawDocs = await listMyLeadDocs(openId, scope.kind === "only" ? scope.branchId : undefined, input?.updatedAfter);
  return {
    items: rawDocs.filter(keep).map(toLeadListItem), timestamp: new Date().toISOString(),
    agentPendingCount: await countPromise, nextCursor: null, hasMore: false, truncated: rawDocs.length >= 300, scanCapped: false,
  };
}

export async function fetchLeadInboxPage({ baseQuery, cursor, pageSize = 100, keep }: FetchLeadInboxPageParams): Promise<FetchLeadInboxPageResult> {
  const targetPageSize = pageSize ?? 100, BATCH_SIZE = 300, MAX_ROUNDS = 4;
  const accumulatedDocs: any[] = [];
  let currentCursor: LeadInboxCursor | null = cursor ? { ...cursor } : null, nextCursor: LeadInboxCursor | null = null;
  let hasMore = false, scanCapped = false;

  for (let round = 0; round < MAX_ROUNDS; round++) {
    let q = baseQuery;
    if (currentCursor) q = q.startAfter(toTimestamp(currentCursor.updatedAt), currentCursor.id);
    const snap = await q.limit(BATCH_SIZE).get(), batchDocs: any[] = snap.docs || [];
    if (batchDocs.length === 0) { hasMore = false; nextCursor = null; break; }

    let reachedTarget = false;
    for (const doc of batchDocs) {
      if (keep ? keep(doc) : true) {
        accumulatedDocs.push(doc);
        if (accumulatedDocs.length === targetPageSize) {
          hasMore = true; nextCursor = { updatedAt: docUpdatedAtIso(doc), id: doc.id }; reachedTarget = true; break;
        }
      }
    }
    if (reachedTarget) break;
    if (batchDocs.length < BATCH_SIZE) { hasMore = false; nextCursor = null; break; }

    const lastScanned = batchDocs[batchDocs.length - 1];
    currentCursor = { updatedAt: docUpdatedAtIso(lastScanned), id: lastScanned.id };
    if (round === MAX_ROUNDS - 1) { scanCapped = true; hasMore = true; nextCursor = currentCursor; break; }
  }
  return { docs: accumulatedDocs, nextCursor, hasMore, scanCapped };
}
