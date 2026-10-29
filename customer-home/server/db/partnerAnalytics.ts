import { Timestamp } from "firebase-admin/firestore";
import { TRPCError } from "@trpc/server";
import { firestore } from "../_core/firestore.js";
import { CONSULTATIONS } from "./collections.js";
import { memo } from "./readMemo.js";

export type TrackingEventType = "page_view" | "cta_click" | "form_started" | "form_submitted" | "kakao_click" | "referral_visit";
export type AppNotification = { id: string; targetRole: "agent" | "manager" | "admin"; type: string; title: string; body?: string | null; actionUrl?: string | null; isRead: boolean; createdAt: Date; branchId?: string | null; };

function toFirestoreDoc<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const res: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined) continue;
    if (v instanceof Date) res[k] = Timestamp.fromDate(v);
    else if (v && typeof v === "object" && !Array.isArray(v) && !(v instanceof Timestamp)) res[k] = toFirestoreDoc(v as Record<string, unknown>);
    else res[k] = v;
  }
  return res;
}
function fromFirestoreDoc<T>(doc: FirebaseFirestore.DocumentSnapshot): T {
  const convert = (val: unknown): unknown => {
    if (!val) return val;
    if (val instanceof Timestamp || typeof (val as any).toDate === "function") return (val as any).toDate();
    if (Array.isArray(val)) return val.map(convert);
    if (typeof val === "object") return Object.fromEntries(Object.entries(val as Record<string, unknown>).map(([k, v]) => [k, convert(v)]));
    return val;
  };
  return { id: doc.id, ...(convert(doc.data() ?? {}) as Record<string, unknown>) } as T;
}
const safeLimit = <T extends { limit?: any; get: any }>(q: T, limit = 5000): T => (typeof q?.limit === "function" ? q.limit(limit) : q) as T;

export async function getPartnerAnalytics(since: Date, branchIds?: string[]) {
  const sinceTs = Timestamp.fromDate(since), branchKey = branchIds ? branchIds.slice().sort().join(",") : "all";
  return memo(`partnerAnalytics:summary:${branchKey}:${Math.floor(sinceTs.toMillis() / 60000)}`, 60000, async () => {
    const isScoped = branchIds !== undefined;
    if (isScoped && branchIds.length === 0) {
      return {
        visits: null, ctaClicks: null, formStarts: null, submitted: 0, kakaoClicks: null, consultations: 0, referralLeads: [],
        funnelStats: { visitors: null, applied: 0, approved: 0, active: 0, conversionRates: { appliedFromVisitors: null, approvedFromApplied: 0, activeFromApproved: 0 } },
      };
    }
    const [eventsSnap, consultationsSnap, usagesSnap, refCodesSnap] = await Promise.all([
      isScoped ? Promise.resolve({ docs: [] } as any) : safeLimit(firestore.collection("trackingEvents").where("createdAt", ">=", sinceTs).orderBy("createdAt", "desc"), 5000).get(),
      safeLimit(firestore.collection(CONSULTATIONS).where("createdAt", ">=", sinceTs).orderBy("createdAt", "desc"), 5000).get(),
      safeLimit(firestore.collection("referralUsages").where("createdAt", ">=", sinceTs).orderBy("createdAt", "desc"), 5000).get().catch(() => ({ docs: [] } as any)),
      isScoped ? Promise.all(Array.from({ length: Math.ceil(branchIds.length / 10) }, (_, i) => branchIds.slice(i * 10, (i + 1) * 10)).map((c) => firestore.collection("referralCodes").where("branchId", "in", c).limit(1000).get())) : Promise.resolve([]),
    ]);
    const scopedCodes = isScoped ? new Set(refCodesSnap.flatMap((s: any) => s.docs.map((d: any) => (d.data().code as string) || d.id))) : null;
    const events = new Map<string, number>();
    for (const doc of eventsSnap.docs) { const t = doc.data()?.eventType as string | undefined; if (t) events.set(t, (events.get(t) ?? 0) + 1); }

    let applied = 0, approved = 0, consultations = 0;
    const referralCounts = new Map<string | null, number>();
    for (const doc of consultationsSnap.docs) {
      const d = doc.data();
      if (d.isPurged === true) continue;
      if (isScoped && (!d.branchId || !branchIds.includes(d.branchId))) continue;
      consultations += 1;
      if (d.inboundChannel === "partner_recruiting" || !!d.partnerApprovalStatus) {
        applied += 1;
        if (d.partnerApprovalStatus === "approved") approved += 1;
      }
      const code = (d.referralCode as string | undefined) ?? null;
      referralCounts.set(code, (referralCounts.get(code) ?? 0) + 1);
    }
    const activeCodes = new Set<string>();
    usagesSnap.docs.forEach((u: any) => { const c = u.data()?.referralCode; if (c && (!isScoped || scopedCodes?.has(c))) activeCodes.add(c); });
    const referralLeads = Array.from(referralCounts.entries()).map(([code, count]) => ({ code, count })).sort((a, b) => b.count - a.count).slice(0, 10);
    const visitors = isScoped ? null : (events.get("page_view") ?? 0), active = activeCodes.size;
    return {
      visits: visitors, ctaClicks: isScoped ? null : (events.get("cta_click") ?? 0),
      formStarts: isScoped ? null : (events.get("form_started") ?? 0),
      submitted: isScoped ? applied : (events.get("form_submitted") ?? 0),
      kakaoClicks: isScoped ? null : (events.get("kakao_click") ?? 0),
      consultations, referralLeads,
      funnelStats: {
        visitors, applied, approved, active,
        conversionRates: {
          appliedFromVisitors: visitors !== null && visitors > 0 ? Math.round((applied / visitors) * 1000) / 10 : (isScoped ? null : 0),
          approvedFromApplied: applied > 0 ? Math.round((approved / applied) * 1000) / 10 : 0,
          activeFromApproved: approved > 0 ? Math.round((active / approved) * 1000) / 10 : 0,
        },
      },
    };
  });
}

export async function getPartnerAdvancedAnalytics(branchIds?: string[]) {
  const branchKey = branchIds ? branchIds.slice().sort().join(",") : "all";
  return memo(`partnerAnalytics:advanced:${branchKey}`, 60000, async () => {
    const isScoped = branchIds !== undefined;
    if (isScoped && branchIds.length === 0) return { statuses: [], channels: [], campaigns: [], funnels: null, channelsBySource: null };
    const ninetyDaysAgo = Timestamp.fromDate(new Date(Date.now() - 90 * 24 * 60 * 60 * 1000));
    const [consultationsSnap, campaignsSnap, trackingSnap] = await Promise.all([
      firestore.collection(CONSULTATIONS).where("createdAt", ">=", ninetyDaysAgo).orderBy("createdAt", "desc").limit(5000).get(),
      firestore.collection("campaigns").limit(500).get(),
      isScoped ? Promise.resolve({ docs: [] } as any) : firestore.collection("trackingEvents").where("createdAt", ">=", ninetyDaysAgo).orderBy("createdAt", "desc").limit(5000).get(),
    ]);
    const statusMap = new Map<string, number>(), channelMap = new Map<string, number>();
    const consultationList: { status?: string; utmCampaign?: string; referralCode?: string; partnerApprovalStatus?: string }[] = [];
    consultationsSnap.docs.forEach((doc) => {
      const data = doc.data();
      if (isScoped && (!data.branchId || !branchIds.includes(data.branchId))) return;
      const status = (data.status as string | undefined) ?? "new", channel = (data.preferredContactMethod as string | undefined) ?? "전화";
      statusMap.set(status, (statusMap.get(status) ?? 0) + 1);
      channelMap.set(channel, (channelMap.get(channel) ?? 0) + 1);
      consultationList.push({ status, utmCampaign: data.utmCampaign, referralCode: data.referralCode, partnerApprovalStatus: data.partnerApprovalStatus });
    });
    const campaignStats = campaignsSnap.docs.map((doc) => {
      const cData = doc.data(), id = doc.id, utmCampaign = cData.utmCampaign ?? null, referralCode = cData.referralCode ?? null;
      let leads = 0, completed = 0;
      if (utmCampaign || referralCode) {
        for (const lead of consultationList) {
          if ((utmCampaign && lead.utmCampaign === utmCampaign) || (referralCode && lead.referralCode === referralCode)) {
            leads += 1;
            if (lead.partnerApprovalStatus === "approved") completed += 1;
          }
        }
      }
      return { id, name: cData.name ?? "", slug: cData.slug ?? "", spendKrw: cData.spendKrw ?? 0, utmCampaign, referralCode, leads, completed, enabled: cData.enabled !== false };
    });
    let funnels: Array<{ key: string; visits: number; ctaClicks: number; formStarts: number; submitted: number }> | null = null;
    let channelsBySource: Array<{ key: string; visits: number; ctaClicks: number; formStarts: number; submitted: number }> | null = null;
    if (!isScoped) {
      const funnelMap = new Map<string, { key: string; visits: number; ctaClicks: number; formStarts: number; submitted: number }>();
      const sourceMap = new Map<string, { key: string; visits: number; ctaClicks: number; formStarts: number; submitted: number }>();
      trackingSnap.docs.forEach((doc: any) => {
        const row = doc.data(), key = row.referralCode || "직접 유입", source = row.utmSource || "직접 유입";
        const target = funnelMap.get(key) ?? { key, visits: 0, ctaClicks: 0, formStarts: 0, submitted: 0 };
        const sourceTarget = sourceMap.get(source) ?? { key: source, visits: 0, ctaClicks: 0, formStarts: 0, submitted: 0 };
        const eventType = row.eventType as string | undefined;
        if (eventType === "page_view" || eventType === "referral_visit") { target.visits += 1; sourceTarget.visits += 1; }
        else if (eventType === "cta_click") { target.ctaClicks += 1; sourceTarget.ctaClicks += 1; }
        else if (eventType === "form_started") { target.formStarts += 1; sourceTarget.formStarts += 1; }
        else if (eventType === "form_submitted") { target.submitted += 1; sourceTarget.submitted += 1; }
        funnelMap.set(key, target);
        sourceMap.set(source, sourceTarget);
      });
      funnels = Array.from(funnelMap.values());
      channelsBySource = Array.from(sourceMap.values());
    }
    return {
      statuses: Array.from(statusMap.entries()).map(([key, total]) => ({ key, total })),
      channels: Array.from(channelMap.entries()).map(([key, total]) => ({ key, total })),
      campaigns: campaignStats, funnels, channelsBySource,
    };
  });
}

function resolveNotificationBranch(user?: { role?: string; branchId?: string; actorBranchId?: string } | null): "all" | "none" | string {
  if (!user) return "none";
  if (user.role === "president" || user.role === "super_admin") return "all";
  const b = (user.actorBranchId ?? user.branchId ?? "").trim();
  return b ? b : "none";
}

export async function listPartnerAppNotifications(role: "agent" | "manager" | "admin" | Array<"agent" | "manager" | "admin"> = "agent", user?: any): Promise<AppNotification[]> {
  const scope = resolveNotificationBranch(user);
  if (scope === "none") return [];
  const one = async (r: string) => (await firestore.collection("appNotifications").where("targetRole", "==", r).where("isRead", "==", false).orderBy("createdAt", "desc").limit(50).get()).docs.map((doc) => fromFirestoreDoc<AppNotification>(doc));
  const raw = (await Promise.all((Array.isArray(role) ? role : [role]).map(one))).flat().sort((a, b) => new Date((b as any).createdAt).getTime() - new Date((a as any).createdAt).getTime());
  // ponytail: limit(50) 뒤 지점 필터 — 다른 지점 알림이 몰리면 내 지점 알림이 덜 보인다, 필요하면 branchId 복합 색인
  return scope === "all" ? raw : raw.filter((doc) => doc.branchId === scope);
}

export async function createPartnerAppNotification(input: { targetRole: "agent" | "manager" | "admin"; type: string; title: string; body?: string | null; actionUrl?: string | null; branchId?: string | null }): Promise<void> {
  await firestore.collection("appNotifications").add(toFirestoreDoc({ targetRole: input.targetRole, type: input.type, title: input.title, body: input.body ?? null, actionUrl: input.actionUrl ?? null, isRead: false, createdAt: new Date(), branchId: input.branchId ?? null }));
}

export async function markPartnerAppNotificationRead(id: string | number, user?: any): Promise<void> {
  const ref = firestore.collection("appNotifications").doc(String(id));
  const snap = await ref.get();
  if (!snap.exists) throw new TRPCError({ code: "NOT_FOUND", message: "알림을 찾을 수 없습니다." });
  const data = snap.data() as any;
  const scope = resolveNotificationBranch(user);
  if (scope !== "all" && data?.branchId !== scope) throw new TRPCError({ code: "NOT_FOUND", message: "알림을 찾을 수 없습니다." });
  await ref.update({ isRead: true });
}

export async function getInactivePartners(days = 30, branchIds?: string[]) {
  const threshold = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  if (branchIds && branchIds.length === 0) return [];
  try {
    const usages = await firestore.collection("referralUsages").where("createdAt", ">=", threshold).limit(5000).get(), active = new Set(usages.docs.map(u => u.data().referralCode));
    const snap = await firestore.collection("referralCodes").where("enabled", "==", true).limit(500).get();
    return snap.docs.flatMap(d => {
      const x = d.data(), c = x.createdAt?.toDate ? x.createdAt.toDate() : x.createdAt ? new Date(x.createdAt) : null;
      if (branchIds && (!x.branchId || !branchIds.includes(x.branchId))) return [];
      return active.has(x.code) || active.has(d.id) || !c || !(c < threshold) ? [] : [{ id: d.id, label: x.label, code: x.code, inactiveDays: days }];
    });
  } catch { return []; }
}
