import { firestore } from "../_core/firestore.js";

export interface FunnelStep {
  stage: string;
  name: string;
  count: number;
  conversionRate: number; // 전체 대비 도달율 (%)
  dropoffRate: number;    // 직전 단계 대비 이탈율 (%)
}

export interface AgentPerformance {
  agentId: string;
  agentName: string;
  assignedCount: number;
  wonCount: number;
  conversionRate: number; // 계약 전환율 (%)
  avgResponseMinutes: number | null; // 평균 첫 응답 (분)
  slaComplianceRate: number | null;  // 30분 SLA 준수율 (%)
}

export function computeFunnelMetrics(leads: any[]): FunnelStep[] {
  const total = leads.length;
  if (total === 0) {
    return [
      { stage: "received", name: "접수", count: 0, conversionRate: 0, dropoffRate: 0 },
      { stage: "contacted", name: "상담 접촉", count: 0, conversionRate: 0, dropoffRate: 0 },
      { stage: "quoted", name: "견적/진단", count: 0, conversionRate: 0, dropoffRate: 0 },
      { stage: "contracted", name: "계약 체결", count: 0, conversionRate: 0, dropoffRate: 0 },
      { stage: "installed", name: "설치 완료", count: 0, conversionRate: 0, dropoffRate: 0 },
    ];
  }

  let contacted = 0;
  let quoted = 0;
  let contracted = 0;
  let installed = 0;

  for (const l of leads) {
    const stage = l.leadStage || l.status || "new";
    if (stage !== "new" && stage !== "cancelled" && stage !== "lost") {
      contacted++;
    }
    if (["quote_sent", "installation_review", "won", "contract_ready", "installed"].includes(stage)) {
      quoted++;
    }
    if (["won", "contract_ready", "installed"].includes(stage)) {
      contracted++;
    }
    if (stage === "installed" || l.installedAt) {
      installed++;
    }
  }

  const steps = [
    { stage: "received", name: "접수", count: total },
    { stage: "contacted", name: "상담 접촉", count: contacted },
    { stage: "quoted", name: "견적/진단", count: quoted },
    { stage: "contracted", name: "계약 체결", count: contracted },
    { stage: "installed", name: "설치 완료", count: installed },
  ];

  return steps.map((s, idx) => {
    const conversionRate = Math.round((s.count / total) * 100);
    const prevCount = idx === 0 ? total : steps[idx - 1].count;
    const dropoffRate = prevCount > 0 ? Math.max(0, Math.round(((prevCount - s.count) / prevCount) * 100)) : 0;
    return {
      stage: s.stage,
      name: s.name,
      count: s.count,
      conversionRate,
      dropoffRate,
    };
  });
}

export function computeAgentPerformanceMetrics(leads: any[], users: any[]): AgentPerformance[] {
  const agentMap = new Map<string, {
    name: string;
    assigned: number;
    won: number;
    totalResponseMs: number;
    responseCount: number;
    slaOnTime: number;
  }>();

  for (const u of users) {
    const id = u.openId || u.id;
    if (id) {
      agentMap.set(id, {
        name: u.name || u.email || id,
        assigned: 0,
        won: 0,
        totalResponseMs: 0,
        responseCount: 0,
        slaOnTime: 0,
      });
    }
  }

  for (const lead of leads) {
    const assigneeId = lead.assigneeId;
    if (!assigneeId) continue;

    let stat = agentMap.get(assigneeId);
    if (!stat) {
      stat = {
        name: lead.assigneeName || assigneeId,
        assigned: 0,
        won: 0,
        totalResponseMs: 0,
        responseCount: 0,
        slaOnTime: 0,
      };
      agentMap.set(assigneeId, stat);
    }

    stat.assigned++;
    const stage = lead.leadStage || lead.status;
    if (stage === "won" || stage === "contract_ready") {
      stat.won++;
    }

    const rawCreated = lead.createdAt;
    const createdAt = rawCreated?.toDate ? rawCreated.toDate() : rawCreated ? new Date(rawCreated) : null;
    const rawContact = lead.firstContactAt;
    const firstContactAt = rawContact?.toDate ? rawContact.toDate() : rawContact ? new Date(rawContact) : null;

    if (createdAt && firstContactAt) {
      const diffMs = Math.max(0, firstContactAt.getTime() - createdAt.getTime());
      stat.totalResponseMs += diffMs;
      stat.responseCount++;
      if (diffMs <= 30 * 60 * 1000) {
        stat.slaOnTime++;
      }
    }
  }

  return Array.from(agentMap.entries())
    .map(([id, s]) => {
      const conversionRate = s.assigned > 0 ? Math.round((s.won / s.assigned) * 100) : 0;
      const avgResponseMinutes = s.responseCount > 0 ? Math.round(s.totalResponseMs / s.responseCount / 60000) : null;
      const slaComplianceRate = s.responseCount > 0 ? Math.round((s.slaOnTime / s.responseCount) * 100) : null;
      return {
        agentId: id,
        agentName: s.name,
        assignedCount: s.assigned,
        wonCount: s.won,
        conversionRate,
        avgResponseMinutes,
        slaComplianceRate,
      };
    })
    .sort((a, b) => b.wonCount - a.wonCount || b.conversionRate - a.conversionRate);
}

export async function getReportsAnalytics(params: { branchId?: string; from?: Date; to?: Date }) {
  let query = firestore.collection("consultationRequests") as FirebaseFirestore.Query;
  if (params.branchId) {
    query = query.where("branchId", "==", params.branchId);
  }

  const [leadsSnap, usersSnap] = await Promise.all([
    query.orderBy("createdAt", "desc").limit(500).get(),
    firestore.collection("users").limit(100).get(),
  ]);

  const leads = leadsSnap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .filter((l: any) => {
      if (l.isPurged === true) return false;
      const rawCreated = l.createdAt;
      const d = rawCreated?.toDate ? rawCreated.toDate() : rawCreated ? new Date(rawCreated) : null;
      if (!d) return true;
      if (params.from && d < params.from) return false;
      if (params.to && d > params.to) return false;
      return true;
    });

  const users = usersSnap.docs.map((d) => ({ id: d.id, ...d.data() }));

  return {
    funnel: computeFunnelMetrics(leads),
    agentPerformance: computeAgentPerformanceMetrics(leads, users),
    totalLeads: leads.length,
  };
}
