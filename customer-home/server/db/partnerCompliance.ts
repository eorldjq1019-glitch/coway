import crypto from "crypto";
import { Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import { CONSULTATIONS } from "./collections.js";
import { ENV } from "../_core/env.js";

export interface PrivacyConsentRecord {
  id: string;
  userId?: string;
  version: string;
  consentedAt: Date;
  ipHash: string;
  userAgent?: string;
}

export interface ComplianceFlag {
  id: string;
  targetCode: string;
  ipHash: string;
  reason: string;
  occurrences: number;
  status: "flagged" | "held" | "cleared";
  createdAt: Date;
}

function safeLimit<T extends { limit?: any; get: any }>(q: T, limit = 100): T {
  return (typeof q?.limit === "function" ? q.limit(limit) : q) as T;
}

export function hashIp(ip: string): string {
  const h = ENV.ipHashSecret ? crypto.createHmac("sha256", ENV.ipHashSecret).update(ip) : crypto.createHash("sha256").update(ip);
  return h.digest("hex").slice(0, 16);
}

export async function recordPrivacyConsent(params: {
  userId?: string;
  version: string;
  ip: string;
  userAgent?: string;
}): Promise<string> {
  const now = new Date();
  const ipHash = hashIp(params.ip || "127.0.0.1");

  const ref = await firestore.collection("privacy_consents").add({
    userId: params.userId ?? null,
    version: params.version,
    ipHash,
    userAgent: params.userAgent ?? null,
    agreedAt: Timestamp.fromDate(now),
  });

  return ref.id;
}

export async function checkReferralAbuse(params: {
  code: string;
  ip?: string;
  threshold?: number;
}): Promise<{ isAbuse: boolean; count: number; flagId?: string }> {
  return checkReferralAbuseByHash(params.code, hashIp(params.ip || "127.0.0.1"), params.threshold);
}

export async function checkReferralAbuseByHash(code: string, ipHash: string, thresholdArg?: number): Promise<{ isAbuse: boolean; count: number; flagId?: string }> {
  const params = { code };
  const threshold = thresholdArg ?? 5;
  const past24h = new Date(Date.now() - 24 * 60 * 60 * 1000);

  try {
    const q = firestore
      .collection(CONSULTATIONS)
      .where("referralCode", "==", params.code)
      .where("ipHash", "==", ipHash)
      .where("createdAt", ">=", Timestamp.fromDate(past24h));
    const snap = await safeLimit(q, 100).get();

    const count = snap.size;

    if (count >= threshold) {
      // 플래그 및 보류 기록
      const flagRef = await firestore.collection("compliance_flags").add({
        targetCode: params.code,
        ipHash,
        reason: `동일 IP(${ipHash})에서 24시간 내 ${count}회 이상 추천 신청 인입 (임계값 ${threshold}회 초과)`,
        occurrences: count,
        status: "held",
        createdAt: Timestamp.fromDate(new Date()),
      });

      // 감사로그 WORM 기록
      await firestore.collection("auditLogs").add({
        action: "compliance.abuse_detected",
        actor: "system_detector",
        detail: `추천인 코드 [${params.code}] 남용 감지: ${count}회 발생, 즉시 보류 플래그 부여`,
        targetCode: params.code,
        ipHash,
        timestamp: Timestamp.fromDate(new Date()),
      });

      return { isAbuse: true, count, flagId: flagRef.id };
    }

    return { isAbuse: false, count };
  } catch {
    return { isAbuse: false, count: 0 };
  }
}

export async function listComplianceFlags(): Promise<ComplianceFlag[]> {
  try {
    const snap = await firestore
      .collection("compliance_flags")
      .orderBy("createdAt", "desc")
      .limit(30)
      .get();

    return snap.docs.map((doc) => {
      const d = doc.data();
      return {
        id: doc.id,
        targetCode: d.targetCode || "",
        ipHash: d.ipHash || "",
        reason: d.reason || "",
        occurrences: d.occurrences || 0,
        status: d.status || "flagged",
        createdAt: d.createdAt?.toDate ? d.createdAt.toDate() : new Date(),
      };
    });
  } catch {
    return [];
  }
}

export async function resolveComplianceFlag(flagId: string, status: "held" | "cleared"): Promise<void> {
  await firestore.collection("compliance_flags").doc(flagId).set(
    {
      status,
      resolvedAt: Timestamp.fromDate(new Date()),
    },
    { merge: true }
  );
}
