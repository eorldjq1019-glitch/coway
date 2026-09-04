import { Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import { hourKst } from "../../shared/kst.js";
import { captureServerError } from "../_core/monitoring.js";

export interface SecurityAlert {
  id: string;
  type: "unmask_surge" | "night_access" | "failed_logins" | "suspicious_ip";
  severity: "low" | "medium" | "high" | "critical";
  message: string;
  metadata?: Record<string, unknown>;
  status: "open" | "resolved" | "dismissed";
  resolvedBy?: string;
  resolvedAt?: Date;
  createdAt: Date;
}

export async function createSecurityAlert(params: {
  type: SecurityAlert["type"];
  severity: SecurityAlert["severity"];
  message: string;
  metadata?: Record<string, unknown>;
}): Promise<string> {
  const now = new Date();
  const ref = await firestore.collection("security_alerts").add({
    type: params.type,
    severity: params.severity,
    message: params.message,
    metadata: params.metadata || null,
    status: "open",
    createdAt: Timestamp.fromDate(now),
  });
  return ref.id;
}

export async function getSecurityAlerts(limit = 30): Promise<SecurityAlert[]> {
  try {
    const snap = await firestore
      .collection("security_alerts")
      .orderBy("createdAt", "desc")
      .limit(limit)
      .get();

    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        type: data.type || "unmask_surge",
        severity: data.severity || "medium",
        message: data.message || "보안 이상 징후 감지",
        metadata: data.metadata || undefined,
        status: data.status || "open",
        resolvedBy: data.resolvedBy || undefined,
        resolvedAt: data.resolvedAt?.toDate ? data.resolvedAt.toDate() : undefined,
        createdAt: data.createdAt?.toDate ? data.createdAt.toDate() : new Date(),
      };
    });
  } catch (e) {
    captureServerError(e, { stage: "securityAlerts.list" });
    return [];
  }
}

export async function evaluateSecurityThreats(): Promise<SecurityAlert[]> {
  const alerts: SecurityAlert[] = [];
  const now = new Date();
  const currentHour = hourKst(now);

  // 1. 심야 시간대(22:00~06:00) 관리자 접근 검사
  if (currentHour >= 22 || currentHour < 6) {
    const nightAlertId = await createSecurityAlert({
      type: "night_access",
      severity: "medium",
      message: `심야 시간대(${currentHour}:00) 관리자 시스템 접근이 감지되었습니다.`,
      metadata: { hour: currentHour, evaluatedAt: now.toISOString() },
    });
    alerts.push({
      id: nightAlertId,
      type: "night_access",
      severity: "medium",
      message: `심야 시간대(${currentHour}:00) 관리자 시스템 접근 감지`,
      status: "open",
      createdAt: now,
    });
  }

  // 2. 10분 내 번호 해제 10건 이상 감지 (최근 감사로그 검사)
  try {
    const tenMinAgo = new Date(now.getTime() - 10 * 60 * 1000);
    const unmaskSnap = await firestore
      .collection("auditLogs")
      .where("action", "==", "phone_unmasked")
      .where("timestamp", ">=", Timestamp.fromDate(tenMinAgo))
      .limit(20)
      .get();

    if (unmaskSnap.size >= 10) {
      const surgeAlertId = await createSecurityAlert({
        type: "unmask_surge",
        severity: "critical",
        message: `최근 10분간 고객 연락처 마스킹 해제 ${unmaskSnap.size}건 급증 (임계치: 10건 초과)`,
        metadata: { count: unmaskSnap.size, evaluatedAt: now.toISOString() },
      });
      alerts.push({
        id: surgeAlertId,
        type: "unmask_surge",
        severity: "critical",
        message: `고객 연락처 마스킹 해제 급증 (${unmaskSnap.size}건)`,
        status: "open",
        createdAt: now,
      });
    }
  } catch {
    // best-effort
  }

  return alerts;
}

export async function resolveSecurityAlert(alertId: string, resolvedBy: string): Promise<void> {
  await firestore
    .collection("security_alerts")
    .doc(String(alertId))
    .set(
      {
        status: "resolved",
        resolvedBy,
        resolvedAt: Timestamp.fromDate(new Date()),
      },
      { merge: true }
    );
}
