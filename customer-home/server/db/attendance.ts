import { isTestAccountEmail } from "../../shared/testAccount.js";
import { FIELD_STAFF_ROLES } from "../../shared/roles.js";
import { firestore } from "../_core/firestore.js";
import { upsertUser } from "./admin.users.js";
import { ymdKst } from "../../shared/kst.js";
import { captureServerError } from "../_core/monitoring.js";
import { getTodayCallCounts, getMonthlyWonRevenue } from "./agentDailyStats.js";
import { cachedRead, invalidateRead } from "./readCache.js";
export const clearAttendanceCache = () => invalidateRead("attendance");

export type WorkStatus = "on_duty" | "break" | "meeting" | "off_duty";

export interface AgentAttendanceRecord {
  id?: string;
  openId: string;
  branchId: string;
  date: string; // YYYY-MM-DD
  checkInAt: Date;
  checkOutAt?: Date | null;
  workStatus: WorkStatus;
  dailyCallGoal: number;
  dailyCallsCompleted: number;
  updatedAt: Date;
}

function getTodayString(): string {
  return ymdKst();
}

export async function setAgentWorkStatus(
  openId: string,
  branchId: string,
  workStatus: WorkStatus
): Promise<AgentAttendanceRecord> {
  const today = getTodayString();
  const docId = `${openId}_${today}`;
  const ref = firestore.collection("agentAttendances").doc(docId);
  const snap = await ref.get();

  const now = new Date();
  if (!snap.exists) {
    const newRecord: AgentAttendanceRecord = {
      openId,
      branchId,
      date: today,
      checkInAt: now,
      checkOutAt: workStatus === "off_duty" ? now : null,
      workStatus,
      dailyCallGoal: 10,
      dailyCallsCompleted: 0,
      updatedAt: now,
    };
    await ref.set(newRecord);
    // users 컬렉션에도 최신 상태 미러링 (정규 upsertUser 사용, branchId 제외)
    await upsertUser({ openId, workStatus });
    try {
      const uSnap = await firestore.collection("users").where("openId", "==", openId).limit(1).get();
      if (!uSnap.empty) {
        await uSnap.docs[0].ref.update({ workStatus, lastCheckInAt: now });
      }
    } catch (e) {
      captureServerError(e, { stage: "attendance.userSyncNew" });
    }
    invalidateRead("attendance");
    return newRecord;
  }

  const existing = snap.data() as AgentAttendanceRecord;
  const updateData: Partial<AgentAttendanceRecord> = {
    workStatus,
    updatedAt: now,
    ...(workStatus === "off_duty" ? { checkOutAt: now } : {}),
  };
  await ref.update(updateData);
  await upsertUser({ openId, workStatus });
  try {
    const uSnap = await firestore.collection("users").where("openId", "==", openId).limit(1).get();
    if (!uSnap.empty) {
      await uSnap.docs[0].ref.update({ workStatus });
    }
  } catch (e) {
    captureServerError(e, { stage: "attendance.userSyncExisting" });
  }
  invalidateRead("attendance");
  return { ...existing, ...updateData };
}

export async function getAgentTodayAttendance(openId: string): Promise<AgentAttendanceRecord | null> {
  const today = getTodayString();
  const docId = `${openId}_${today}`;
  const snap = await firestore.collection("agentAttendances").doc(docId).get();
  if (!snap.exists) return null;
  return snap.data() as AgentAttendanceRecord;
}

export type AgentStatusItem = {
  openId: string;
  name: string;
  workStatus: WorkStatus;
  activeLeads: number;
  todayCallCount: number;
  monthlyRevenueWon: number;
  lastCheckInTime?: string | null;
  assignPauseFrom?: string | null;
  assignPausedUntil?: string | null;
};

export async function listOnDutyAgents(branchId?: string): Promise<AgentStatusItem[]> {
  const key = `attendance:${branchId ?? "all"}`;
  return cachedRead(key, 60_000, async () => {
    let query = firestore.collection("users").where("role", "in", FIELD_STAFF_ROLES);
    if (branchId && branchId !== "all") {
      query = query.where("branchId", "==", branchId);
    }
    const snap = await query.limit(1000).get();
    const byOpenId = new Map<string, typeof snap.docs[0]>();
    for (const doc of snap.docs) {
      const data = doc.data();
      if (data?.systemAccount === true) continue;
      if (isTestAccountEmail(data?.email)) continue;
      const k = data.openId || doc.id;
      if (!byOpenId.has(k) || doc.id === k) byOpenId.set(k, doc);
    }
    const openIds = Array.from(byOpenId.values()).map((doc) => doc.data().openId || doc.id);
    const [calls, revenue] = await Promise.all([
      getTodayCallCounts(openIds).catch((e) => { captureServerError(e, { stage: "attendance.todayCalls" }); return new Map<string, number>(); }),
      getMonthlyWonRevenue().catch((e) => { captureServerError(e, { stage: "attendance.monthlyRevenue" }); return new Map<string, number>(); }),
    ]);
    return Array.from(byOpenId.values()).map((doc) => {
      const data = doc.data();
      const checkInDate = data.lastCheckInAt ? new Date(data.lastCheckInAt) : null;
      const openId = data.openId || doc.id;
      return {
        openId,
        name: data.name || data.email?.split("@")[0] || "상담원",
        workStatus: (data.workStatus as WorkStatus) || "off_duty",
        activeLeads: data.activeLeads || 0,
        todayCallCount: calls.get(openId) ?? 0,
        monthlyRevenueWon: revenue.get(openId) ?? 0,
        lastCheckInTime: checkInDate ? checkInDate.toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Seoul" }) : null,
        assignPauseFrom: typeof data.assignPauseFrom === "string" ? data.assignPauseFrom : null,
        assignPausedUntil: typeof data.assignPausedUntil === "string" ? data.assignPausedUntil : null,
      };
    });
  });
}
