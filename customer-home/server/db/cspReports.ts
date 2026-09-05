import { Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import { ENV } from "../_core/env.js";

/**
 * CSP Report 수집 및 통계 DB 계층
 * 200줄 단일 책임 원칙 준수
 */

export interface CspReportRecord {
  id?: string;
  report: Record<string, unknown>;
  userAgent: string | null;
  ip: string | null;
  createdAt: Date;
  expiresAt: Date; // 7일 TTL
}

const inMemoryReports: Array<{ id: string; report: any; createdAt: Date }> = [];

export function maskIp(ip: string): string {
  if (!ip) return "";
  if (ip.includes(".")) {
    const parts = ip.split(".");
    if (parts.length === 4) return `${parts[0]}.${parts[1]}.*.*`;
  }
  return "masked-ip";
}

/**
 * CSP 위반 보고서를 cspReports 컬렉션에 7일 TTL로 저장
 */
export async function saveCspReport(params: {
  report: Record<string, unknown>;
  userAgent?: string;
  ip?: string;
}): Promise<string> {
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

  if (ENV.isTestEnv) {
    const id = `test-csp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    inMemoryReports.push({ id, report: params.report, createdAt: now });
    return id;
  }

  const docData = {
    report: params.report,
    userAgent: params.userAgent || null,
    ip: params.ip ? maskIp(params.ip) : null,
    createdAt: Timestamp.fromDate(now),
    expiresAt: Timestamp.fromDate(expiresAt),
  };

  try {
    const ref = await firestore.collection("cspReports").add(docData);
    return ref.id;
  } catch (err) {
    console.error("[cspReports] Firestore 저장 실패 (fallback ID 생성):", err);
    return `fallback-${Date.now()}`;
  }
}

/**
 * 최근 N시간 동안 수집된 CSP 위반 건수 조회
 */
export async function getRecentCspViolationCount(hours = 24): Promise<number> {
  if (ENV.isTestEnv) {
    const threshold = new Date(Date.now() - hours * 60 * 60 * 1000);
    return inMemoryReports.filter((r) => r.createdAt >= threshold).length;
  }

  try {
    const threshold = new Date(Date.now() - hours * 60 * 60 * 1000);
    const snap = await firestore
      .collection("cspReports")
      .where("createdAt", ">=", Timestamp.fromDate(threshold))
      .get();
    return snap.size;
  } catch {
    return 0;
  }
}

