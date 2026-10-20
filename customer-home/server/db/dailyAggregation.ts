import { firestore } from "../_core/firestore.js";
import { Timestamp } from "firebase-admin/firestore";
import { CONSULTATIONS } from "./collections.js";
import { ymdKst } from "../../shared/kst.js";
import { isWon } from "../../shared/leadOutcome.js";
import { countDailyVisitors, classifyVisitorError } from "./dailyVisitors.js";
import { captureServerError } from "../_core/monitoring.js";
import { isPartnerApplication } from "../leadSourceMatch.js";

/**
 * 📊 Daily Stats Precomputation Engine
 * Aggregates dashboard, partner analytics, special code, and catalog metrics
 * into daily documents under `dailyStats/{YYYY-MM-DD}` to eliminate full collection scans.
 * 200-Line Single Responsibility Principle Compliant.
 */

export interface DailyAggregatedStats {
  date: string;
  totalLeads: number;
  newLeads: number;
  wonLeads: number;
  partnerReferrals: number;
  leadsByStage: Record<string, number>;
  leadsByBranch: Record<string, number>;
  totalProducts: number;
  publishedProducts: number;
  uniqueVisitors?: number;
  uniqueVisitorsCapped?: boolean;
  visitorsStatus?: "ok" | "error";
  visitorsError?: string;
  computedAt: string;
}

export function formatKstDate(d: Date = new Date()): string {
  return ymdKst(d);
}

export async function runDailyAggregation(targetDateStr?: string): Promise<DailyAggregatedStats> {
  const dateStr = targetDateStr || formatKstDate();
  const startOfDay = new Date(`${dateStr}T00:00:00+09:00`);
  const endOfDay = new Date(`${dateStr}T23:59:59.999+09:00`);

  const [productsSnap, visitorRes] = await Promise.all([
    firestore.collection("products").limit(200).get(),
    countDailyVisitors(dateStr).catch((err) => ({
      visitors: 0,
      capped: false,
      source: "rest" as const,
      status: "error" as const,
      reason: classifyVisitorError(err),
    })),
  ]);

  // DEF1: 하루 500건 절단 제거 — 페이지네이션으로 전량 조회
  const PAGE_SIZE = 500;
  const leadsDocs: any[] = [];
  let lastDoc: any = null;
  while (true) {
    let q: any = firestore
      .collection(CONSULTATIONS)
      .where("createdAt", ">=", Timestamp.fromDate(startOfDay))
      .where("createdAt", "<=", Timestamp.fromDate(endOfDay))
      .orderBy("createdAt")
      .limit(PAGE_SIZE);
    if (lastDoc && typeof q.startAfter === "function") {
      q = q.startAfter(lastDoc);
    }
    const snap = await q.get();
    if (!snap?.docs || snap.docs.length === 0) break;
    leadsDocs.push(...snap.docs);
    if (snap.docs.length < PAGE_SIZE || typeof q.startAfter !== "function") break;
    lastDoc = snap.docs[snap.docs.length - 1];
  }

  let totalLeads = 0;
  let newLeads = 0;
  let wonLeads = 0;
  let partnerReferrals = 0;
  const leadsByStage: Record<string, number> = {};
  const leadsByBranch: Record<string, number> = {};

  for (const doc of leadsDocs) {
    const data = typeof doc.data === "function" ? doc.data() : doc;
    if (isPartnerApplication(data)) continue;
    if (data.isPurged === true) continue;
    totalLeads++;
    const stage = String(data.leadStage || "new");
    if (data.branchId) {
      const branch = String(data.branchId);
      leadsByBranch[branch] = (leadsByBranch[branch] || 0) + 1;
    }
    leadsByStage[stage] = (leadsByStage[stage] || 0) + 1;
    if (stage === "new") newLeads++;
    if (isWon(data)) wonLeads++;
    if (data.referralCode) partnerReferrals++;
  }

  let totalProducts = productsSnap?.size ?? 0;
  let publishedProducts = 0;
  for (const doc of (productsSnap?.docs ?? [])) {
    const data = (typeof doc.data === "function" ? doc.data() : doc) as Record<string, any>;
    if (data.visible === true || data.visible === 1) publishedProducts++;
  }

  const isVisitorError = visitorRes.status === "error";
  const visitorsError = isVisitorError ? (visitorRes.reason || "unknown") : undefined;

  if (isVisitorError && visitorsError) {
    await captureServerError(new Error(visitorsError), {
      stage: "dailyAggregation.visitors",
      date: dateStr,
      reason: visitorsError,
    });
  }

  const result: DailyAggregatedStats = {
    date: dateStr,
    totalLeads,
    newLeads,
    wonLeads,
    partnerReferrals,
    leadsByStage,
    leadsByBranch,
    totalProducts,
    publishedProducts,
    ...(isVisitorError
      ? { visitorsStatus: "error" as const, visitorsError }
      : {
          uniqueVisitors: visitorRes.visitors,
          uniqueVisitorsCapped: visitorRes.capped,
          visitorsStatus: "ok" as const,
        }),
    computedAt: new Date().toISOString(),
  };

  await firestore.collection("dailyStats").doc(dateStr).set({
    ...result,
    updatedAt: Timestamp.fromDate(new Date()),
  }, { merge: true });

  return result;
}

export async function getDailyStats(dateStr: string): Promise<DailyAggregatedStats | null> {
  const doc = await firestore.collection("dailyStats").doc(dateStr).get();
  if (!doc.exists) return null;
  return doc.data() as DailyAggregatedStats;
}
