import { Timestamp } from "firebase-admin/firestore";
import { TRPCError } from "@trpc/server";
import { firestore } from "../_core/firestore.js";

export const SETTLEMENT_POLICY_KEY = "settlement_pricing_policy";

// S3 단일 계산 통합 완료 — 사장님이 개발자 화면에서 '제품군 단가 시작' 을 눌러야 적용
export const PRODUCT_CATEGORY_START_ENABLED = true;

export type SettlementPricingMode = "product_category" | "tier";

export interface SettlementPolicyVersion {
  version: number;
  mode: SettlementPricingMode;
  effectiveAt: string;
  setBy: string;
  reason: string;
}

export type SettlementPolicyState =
  | { state: "not_started" }
  | { state: SettlementPricingMode; version: number; effectiveAt: string; setBy: string; reason: string };

export function parsePolicyVersions(raw?: string | null): SettlementPolicyVersion[] {
  if (!raw) return [];
  try {
    const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
    return Array.isArray(parsed?.versions) ? parsed.versions : [];
  } catch {
    return [];
  }
}

export function resolvePolicyMode(
  versions: SettlementPolicyVersion[],
  at: string = new Date().toISOString()
): SettlementPolicyState {
  const valid = versions.filter((v) => v && typeof v.effectiveAt === "string" && v.effectiveAt <= at);
  if (valid.length === 0) return { state: "not_started" };
  const last = valid[valid.length - 1];
  return {
    state: last.mode,
    version: last.version,
    effectiveAt: last.effectiveAt,
    setBy: last.setBy,
    reason: last.reason,
  };
}

export async function getSettlementPolicyState(
  at: string = new Date().toISOString(),
  tx?: FirebaseFirestore.Transaction
): Promise<SettlementPolicyState> {
  const docRef = firestore.collection("siteSettings").doc(SETTLEMENT_POLICY_KEY);
  const snap = tx ? await tx.get(docRef) : await docRef.get();
  if (!snap.exists) return { state: "not_started" };
  const raw = snap.data()?.settingValue;
  const versions = parsePolicyVersions(raw);
  return resolvePolicyMode(versions, at);
}

export async function getSettlementPolicyHistory(limit = 20): Promise<SettlementPolicyVersion[]> {
  const docRef = firestore.collection("siteSettings").doc(SETTLEMENT_POLICY_KEY);
  const snap = await docRef.get();
  if (!snap.exists) return [];
  const versions = parsePolicyVersions(snap.data()?.settingValue);
  return versions.slice().sort((a, b) => b.version - a.version).slice(0, limit);
}

export async function appendSettlementPolicyVersion(params: {
  mode: SettlementPricingMode;
  actor: { uid: string; role?: string };
  reason: string;
}): Promise<{ success: true; version: number; mode: SettlementPricingMode }> {
  if (params.mode === "product_category" && !PRODUCT_CATEGORY_START_ENABLED) {
    throw new TRPCError({
      code: "PRECONDITION_FAILED",
      message: "정산 화면 통합이 끝나야 시작할 수 있습니다",
    });
  }

  const trimmedReason = params.reason?.trim();
  if (!trimmedReason || trimmedReason.length < 5) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "사유를 5자 이상 입력해 주세요",
    });
  }

  const policyRef = firestore.collection("siteSettings").doc(SETTLEMENT_POLICY_KEY);
  const auditRef = firestore.collection("auditLogs").doc();

  return await firestore.runTransaction(async (tx) => {
    const snap = await tx.get(policyRef);
    const versions = parsePolicyVersions(snap.exists ? snap.data()?.settingValue : undefined);
    const lastVer = versions.length > 0 ? versions[versions.length - 1].version : 0;
    const lastMode = versions.length > 0 ? versions[versions.length - 1].mode : "not_started";
    const newVersion = lastVer + 1;
    const effectiveAt = new Date().toISOString();

    const newEntry: SettlementPolicyVersion = {
      version: newVersion,
      mode: params.mode,
      effectiveAt,
      setBy: params.actor.uid,
      reason: trimmedReason,
    };

    tx.set(
      policyRef,
      {
        settingKey: SETTLEMENT_POLICY_KEY,
        settingValue: JSON.stringify({ versions: [...versions, newEntry] }),
        updatedAt: Timestamp.fromDate(new Date()),
      },
      { merge: true }
    );

    tx.set(auditRef, {
      action: "settlement.policy_change",
      actorId: params.actor.uid,
      actorRole: params.actor.role ?? "super_admin",
      targetId: SETTLEMENT_POLICY_KEY,
      before: { mode: lastMode, version: lastVer },
      after: { mode: params.mode, version: newVersion },
      reason: trimmedReason,
      createdAt: Timestamp.fromDate(new Date()),
    });

    return { success: true, version: newVersion, mode: params.mode };
  });
}
