import { isWon, toDate, calculateMedian, getProductName } from "../../shared/leadOutcome.js";
import { FIELD_STAFF_ROLES } from "../../shared/roles.js";
import { isSystemUser } from "../../shared/testAccount.js";
import { isPartnerApplication, leadSourceChannel } from "../leadSourceMatch.js";
import { leadAssigneeOf } from "../leadAccessHelpers.js";
import { ymdKst } from "../../shared/kst.js";

export interface OpsDashboardComputeOptions {
  leads: any[];
  users: any[];
  products?: Array<{ id: string; name?: string }> | Map<string, string> | Record<string, string>;
  analytics?: any | null;
  range: { from: string; to: string };
  now?: Date;
  leadTruncated?: boolean;
  analyticsTruncated?: boolean;
}

export function computeOpsDashboard(options: OpsDashboardComputeOptions) {
  const { from: fromStr, to: toStr } = options.range;
  const now = options.now ?? new Date();
  const validLeads = (options.leads || []).filter((lead) => {
    if (isPartnerApplication(lead) || lead.isPurged === true) return false;
    return lead.status !== "deleted" && lead.leadStage !== "deleted";
  });

  const leadsCount = validLeads.length;
  const wonCount = validLeads.filter(isWon).length;
  const conversionRate = leadsCount > 0 ? Math.round((wonCount / leadsCount) * 100) : 0;

  const responseDiffs: number[] = [];
  let within30Count = 0, over24hCount = 0, slaNumerator = 0, slaDenominator = 0, unanswered = 0;

  const agentMap = new Map<string, any>();
  for (const u of options.users || []) {
    if ((u.role && !FIELD_STAFF_ROLES.includes(u.role)) || isSystemUser(u)) continue;
    const uid = u.openId || u.id;
    agentMap.set(uid, {
      userId: uid, name: u.name || (u.email ? u.email.split("@")[0] : uid), role: u.role || "agent",
      assigned: 0, won: 0, diffs: [] as number[], w30: 0, o24: 0, slaNum: 0, slaDen: 0,
    });
  }

  const leadsDailyMap = new Map<string, number>();
  const wonDailyMap = new Map<string, number>();
  const channelMap = new Map<string, { leads: number; won: number }>();
  const productStatMap = new Map<string, { interested: number; won: number }>();

  for (const lead of validLeads) {
    const createdAt = toDate(lead.createdAt);
    const firstContactAt = toDate(lead.firstContactAt);
    const slaDueAt = toDate(lead.slaDueAt);
    const leadWon = isWon(lead);

    if (createdAt) {
      const dStr = ymdKst(createdAt);
      leadsDailyMap.set(dStr, (leadsDailyMap.get(dStr) ?? 0) + 1);
      if (leadWon) wonDailyMap.set(dStr, (wonDailyMap.get(dStr) ?? 0) + 1);
    }

    if (createdAt && firstContactAt) {
      const diffMs = Math.max(0, firstContactAt.getTime() - createdAt.getTime());
      const diffMin = diffMs / 60000;
      responseDiffs.push(diffMin);
      if (diffMin <= 30) within30Count++;
      if (diffMs > 24 * 3600000) over24hCount++;
    } else {
      unanswered++;
    }

    if (slaDueAt) {
      if (firstContactAt) {
        slaDenominator++;
        if (firstContactAt.getTime() <= slaDueAt.getTime()) slaNumerator++;
      } else if (now.getTime() >= slaDueAt.getTime()) {
        slaDenominator++;
      }
    }

    const assignee = leadAssigneeOf(lead);
    const ag = assignee ? agentMap.get(assignee) : null;
    if (ag) {
      ag.assigned++;
      if (leadWon) ag.won++;
      if (createdAt && firstContactAt) {
        const diffMs = Math.max(0, firstContactAt.getTime() - createdAt.getTime());
        ag.diffs.push(diffMs / 60000);
        if (diffMs <= 30 * 60000) ag.w30++;
        if (diffMs > 24 * 3600000) ag.o24++;
      }
      if (slaDueAt) {
        if (firstContactAt) {
          ag.slaDen++;
          if (firstContactAt.getTime() <= slaDueAt.getTime()) ag.slaNum++;
        } else if (now.getTime() >= slaDueAt.getTime()) {
          ag.slaDen++;
        }
      }
    }

    const ch = leadSourceChannel(lead.source) ?? "direct";
    const chStat = channelMap.get(ch) ?? { leads: 0, won: 0 };
    chStat.leads++;
    if (leadWon) chStat.won++;
    channelMap.set(ch, chStat);

    const pIds = new Set<string>();
    if (Array.isArray(lead.planJson?.productIds)) {
      for (const id of lead.planJson.productIds) if (typeof id === "string" && id.trim()) pIds.add(id.trim());
    }
    if (typeof lead.planJson?.productId === "string" && lead.planJson.productId.trim()) {
      pIds.add(lead.planJson.productId.trim());
    }
    pIds.forEach((pid) => {
      const pStat = productStatMap.get(pid) ?? { interested: 0, won: 0 };
      pStat.interested++;
      if (leadWon) pStat.won++;
      productStatMap.set(pid, pStat);
    });
  }

  const analyticsDailyMap = new Map<string, number>();
  if (options.analytics?.daily && Array.isArray(options.analytics.daily)) {
    for (const d of options.analytics.daily) analyticsDailyMap.set(d.date, d.uniqueVisitors ?? 0);
  }

  const daily: Array<{ date: string; visitors: number | null; leads: number; won: number }> = [];
  let curr = new Date(`${fromStr}T00:00:00+09:00`);
  const end = new Date(`${toStr}T00:00:00+09:00`);
  while (curr <= end) {
    const dKey = ymdKst(curr);
    daily.push({
      date: dKey,
      visitors: options.analytics ? (analyticsDailyMap.get(dKey) ?? 0) : null,
      leads: leadsDailyMap.get(dKey) ?? 0,
      won: wonDailyMap.get(dKey) ?? 0,
    });
    curr = new Date(curr.getTime() + 86400000);
  }

  const fMap = new Map<string, number>();
  if (options.analytics?.funnel && Array.isArray(options.analytics.funnel)) {
    for (const f of options.analytics.funnel) fMap.set(f.stage, f.count ?? 0);
  }

  const agents = Array.from(agentMap.values()).map((ag) => ({
    userId: ag.userId, name: ag.name, role: ag.role, assigned: ag.assigned, won: ag.won,
    conversionRate: ag.assigned > 0 ? Math.round((ag.won / ag.assigned) * 100) : 0,
    firstResponseMedianMin: calculateMedian(ag.diffs),
    within30Rate: ag.diffs.length > 0 ? Math.round((ag.w30 / ag.diffs.length) * 100) : null,
    slaComplianceRate: ag.slaDen > 0 ? Math.round((ag.slaNum / ag.slaDen) * 100) : null,
    over24hCount: ag.o24,
  })).sort((a, b) => {
    if (a.assigned === 0 && b.assigned > 0) return 1;
    if (a.assigned > 0 && b.assigned === 0) return -1;
    if (b.won !== a.won) return b.won - a.won;
    if (b.conversionRate !== a.conversionRate) return b.conversionRate - a.conversionRate;
    return b.assigned - a.assigned;
  });

  const products = Array.from(productStatMap.entries())
    .map(([productId, st]) => ({
      productId, name: getProductName(productId, options.products), interested: st.interested, won: st.won,
    }))
    .sort((a, b) => b.interested - a.interested || b.won - a.won).slice(0, 20);

  return {
    range: { from: fromStr, to: toStr },
    leadTruncated: Boolean(options.leadTruncated),
    analyticsTruncated: Boolean(options.analyticsTruncated),
    kpi: {
      leads: leadsCount, won: wonCount, conversionRate,
      firstResponseMedianMin: calculateMedian(responseDiffs),
      within30Rate: responseDiffs.length > 0 ? Math.round((within30Count / responseDiffs.length) * 100) : null,
      slaComplianceRate: slaDenominator > 0 ? Math.round((slaNumerator / slaDenominator) * 100) : null,
      over24hCount, unanswered,
      visitors: options.analytics ? (options.analytics.uniqueVisitors ?? 0) : null,
      visitorsApprox: true,
    },
    daily,
    funnel: [
      { step: "visit" as const, count: options.analytics ? (fMap.get("page_view") ?? 0) : null },
      { step: "product_view" as const, count: options.analytics ? (fMap.get("product_sheet") ?? 0) : null },
      { step: "consult_open" as const, count: options.analytics ? (fMap.get("consult_open") ?? 0) : null },
      { step: "lead" as const, count: leadsCount },
      { step: "won" as const, count: wonCount },
    ],
    channels: Array.from(channelMap.entries()).map(([channel, st]) => ({
      channel, label: channel, leads: st.leads, won: st.won,
    })),
    agents,
    products,
    devices: options.analytics?.devices ? {
      mobile: (Number(options.analytics.devices.mobile || 0) + Number(options.analytics.devices.desktop || 0)) ? Math.round((Number(options.analytics.devices.mobile || 0) / (Number(options.analytics.devices.mobile || 0) + Number(options.analytics.devices.desktop || 0))) * 100) : 0,
      desktop: (Number(options.analytics.devices.mobile || 0) + Number(options.analytics.devices.desktop || 0)) ? 100 - (Math.round((Number(options.analytics.devices.mobile || 0) / (Number(options.analytics.devices.mobile || 0) + Number(options.analytics.devices.desktop || 0))) * 100)) : 0,
    } : null,
  };
}
