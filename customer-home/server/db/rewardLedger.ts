import { TRPCError } from "@trpc/server";
import { FieldValue } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import { normalizeRole } from "../_core/roles.js";
import { monthKeyKst, ymdKst } from "../../shared/kst.js";
import { normalizeContractNo, contractNoKey } from "../../shared/rewardContractNo.js";
import { isPartnerApplicantDoc } from "./partnerPortal.js";
import { WON_STAGES } from "../../shared/leadOutcome.js";
import { parsePolicyVersions, resolvePolicyMode } from "./settlementPolicy.js";
import { validateContractItemsInput, calculateProductCategorySnapshot } from "./rewardPricing.js";
import { assertRewardMonthOpen } from "./rewardMonthGuard.js";

export const REWARD_ELIGIBLE_STAGES = WON_STAGES;

export function deriveRewardTrack(d: any): "contract" | "referral" | null {
  if (!d || isPartnerApplicantDoc(d) || !d.referralCode) return null;
  return d.referralTrack === "referral" ? "referral" : "contract";
}

export function resolvePayableMonth(contractMonth: string, nowMonth: string, statuses: Record<string, string | undefined>): string {
  const [y, m] = nowMonth.split("-").map(Number);
  const nextMonth = `${m === 12 ? y + 1 : y}-${String(m === 12 ? 1 : m + 1).padStart(2, "0")}`;
  for (const ym of [contractMonth, nowMonth, nextMonth]) {
    const st = statuses[ym];
    if (!st || st === "open" || st === "draft") return ym;
  }
  throw new TRPCError({ code: "PRECONDITION_FAILED", message: "정산이 열린 달이 없습니다" });
}

function checkContractDate(dateStr: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) throw new TRPCError({ code: "BAD_REQUEST", message: "계약일자가 올바르지 않습니다." });
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) throw new TRPCError({ code: "BAD_REQUEST", message: "계약일자가 올바르지 않습니다." });
  if (dateStr > ymdKst()) throw new TRPCError({ code: "BAD_REQUEST", message: "미래 날짜는 계약일로 입력할 수 없습니다." });
}

export async function requestReward(params: {
  consultationId: string; contractNoRaw: string; contractDate: string; actorId: string;
  requestedTrack?: "contract" | "referral"; trackReason?: string;
}) {
  const normalized = normalizeContractNo(params.contractNoRaw);
  if (!normalized) throw new TRPCError({ code: "BAD_REQUEST", message: "계약번호는 영문·숫자 6~30자로 입력하세요" });
  checkContractDate(params.contractDate);

  const requestedTrack = params.requestedTrack ?? "referral";
  const trimmedReason = params.trackReason?.trim();
  if (requestedTrack === "contract" && (!trimmedReason || trimmedReason.length < 5 || trimmedReason.length > 200)) {
    throw new TRPCError({ code: "BAD_REQUEST", message: "계약 보상을 요청하려면 이유를 5자 이상 적어 주세요" });
  }

  const key = contractNoKey(normalized);
  const leadRef = firestore.collection("consultationRequests").doc(params.consultationId);
  const contractRef = firestore.collection("rewardContractNos").doc(key);

  await firestore.runTransaction(async (tx) => {
    const [leadSnap, contractSnap] = await Promise.all([tx.get(leadRef), tx.get(contractRef)]);
    if (!leadSnap.exists) throw new TRPCError({ code: "NOT_FOUND", message: "상담 정보를 찾을 수 없습니다." });
    const lead = leadSnap.data() || {};
    if (!deriveRewardTrack(lead)) throw new TRPCError({ code: "BAD_REQUEST", message: "추천 코드가 없는 상담은 보상 대상이 아닙니다" });
    if (!lead.leadStage || !(REWARD_ELIGIBLE_STAGES as readonly string[]).includes(lead.leadStage)) {
      throw new TRPCError({ code: "PRECONDITION_FAILED", message: "계약 완료 이후 단계에서만 신청할 수 있습니다" });
    }
    if (lead.rewardStatus && lead.rewardStatus !== "void") throw new TRPCError({ code: "CONFLICT", message: "이미 보상이 진행 중인 상담입니다" });
    if (contractSnap.exists && contractSnap.data()?.status === "held") throw new TRPCError({ code: "CONFLICT", message: "이미 다른 상담에 쓰인 계약번호입니다" });

    tx.set(contractRef, { normalized, holderConsultationId: params.consultationId, status: "held", updatedAt: new Date() });
    tx.update(leadRef, {
      rewardTrack: "referral", rewardTrackRequested: requestedTrack, rewardTrackReason: trimmedReason || FieldValue.delete(),
      rewardTrackDecidedBy: FieldValue.delete(), rewardStatus: "requested", rewardContractNo: normalized, rewardContractNoKey: key,
      rewardContractDate: params.contractDate, rewardContractMonth: params.contractDate.slice(0, 7), rewardRequestedBy: params.actorId,
      rewardRequestedAt: new Date().toISOString(), rewardVoidReason: FieldValue.delete(), rewardVoidedBy: FieldValue.delete(),
      rewardVoidedAt: FieldValue.delete(), rewardApprovedBy: FieldValue.delete(), rewardApprovedAt: FieldValue.delete(),
      rewardPayableMonth: FieldValue.delete(), rewardPricingMode: FieldValue.delete(), rewardPricingSnapshot: FieldValue.delete(),
      rewardContractItems: FieldValue.delete(),
    });
  });

  return { rewardStatus: "requested" as const };
}

export async function approveReward(params: {
  consultationId: string; actorId: string; actorRole?: string | null; track?: "contract" | "referral";
  contractItems?: Array<{ productId: string; qty: number }>; quoteRevision?: number;
}) {
  const leadRef = firestore.collection("consultationRequests").doc(params.consultationId);
  const nowMonth = monthKeyKst();
  const [y, m] = nowMonth.split("-").map(Number);
  const nextMonth = `${m === 12 ? y + 1 : y}-${String(m === 12 ? 1 : m + 1).padStart(2, "0")}`;
  let finalPayableMonth = "", finalTrack: "contract" | "referral" = "referral", requestedTrack: string | null = null;
  let finalPricingMode: "legacy" | "tier" | "product_category" = "legacy";
  const deduplicatedItems = validateContractItemsInput(params.contractItems);

  await firestore.runTransaction(async (tx) => {
    const leadSnap = await tx.get(leadRef);
    if (!leadSnap.exists) throw new TRPCError({ code: "NOT_FOUND", message: "상담 정보를 찾을 수 없습니다." });
    const lead = leadSnap.data() || {};
    if (lead.rewardStatus !== "requested") throw new TRPCError({ code: "CONFLICT", message: "승인 대기 상태가 아닙니다" });
    if (!lead.leadStage || !(REWARD_ELIGIBLE_STAGES as readonly string[]).includes(lead.leadStage)) {
      throw new TRPCError({ code: "PRECONDITION_FAILED", message: "계약 완료 이후 단계가 아닙니다(취소됐다면 반려하세요)" });
    }
    if (params.actorId && params.actorId === lead.rewardRequestedBy && normalizeRole(params.actorRole) !== "president") {
      throw new TRPCError({ code: "FORBIDDEN", message: "신청한 사람은 승인할 수 없습니다" });
    }

    finalTrack = params.track ?? (lead.rewardTrackRequested === "contract" ? "contract" : "referral");
    requestedTrack = lead.rewardTrackRequested ?? null;
    const contractMonth = lead.rewardContractMonth || lead.rewardContractDate?.slice(0, 7) || nowMonth;

    const [policySnap, commSnap, cSnap, nSnap, xSnap, ...prodSnaps] = await Promise.all([
      tx.get(firestore.collection("siteSettings").doc("settlement_pricing_policy")),
      tx.get(firestore.collection("siteSettings").doc("commission")),
      tx.get(firestore.collection("settlements").doc(contractMonth)),
      tx.get(firestore.collection("settlements").doc(nowMonth)),
      tx.get(firestore.collection("settlements").doc(nextMonth)),
      ...deduplicatedItems.map((it) => tx.get(firestore.collection("products").doc(it.productId))),
    ]);

    const policyState = resolvePolicyMode(parsePolicyVersions(policySnap.exists ? policySnap.data()?.settingValue : undefined));
    let snapshot: any = null;

    if (policyState.state === "product_category" && finalTrack === "contract") {
      const curRev = Number(lead.quoteRevision) || 0;
      if ((params.quoteRevision ?? 0) !== curRev) {
        throw new TRPCError({ code: "CONFLICT", message: "견적이 바뀌었습니다. 다시 확인해 주세요" });
      }
      const productsMap = new Map<string, any>();
      prodSnaps.forEach((ps) => productsMap.set(ps.id, ps.exists ? { id: ps.id, ...ps.data() } : null));
      const commRaw = commSnap.exists ? commSnap.data() : null;
      const commData = commRaw?.settingValue ? JSON.parse(commRaw.settingValue) : commRaw;
      snapshot = calculateProductCategorySnapshot({
        policyVersion: policyState.version ?? 1, quoteRevision: curRev, approvedBy: params.actorId,
        approvedAt: new Date().toISOString(), contractItems: deduplicatedItems, productsMap, commission: commData,
      });
      finalPricingMode = "product_category";
    } else {
      finalPricingMode = policyState.state === "tier" ? "tier" : "legacy";
    }

    finalPayableMonth = resolvePayableMonth(contractMonth, nowMonth, {
      [contractMonth]: cSnap.data()?.status, [nowMonth]: nSnap.data()?.status, [nextMonth]: xSnap.data()?.status,
    });

    const updateData: Record<string, any> = {
      rewardStatus: "approved", rewardTrack: finalTrack, rewardTrackDecidedBy: params.actorId,
      rewardPayableMonth: finalPayableMonth, rewardApprovedBy: params.actorId, rewardApprovedAt: new Date().toISOString(),
      rewardPricingMode: finalPricingMode,
    };
    if (finalPricingMode === "product_category" && snapshot) updateData.rewardPricingSnapshot = snapshot;
    else if (deduplicatedItems.length > 0) updateData.rewardContractItems = deduplicatedItems;

    tx.update(leadRef, updateData);
  });

  return { rewardStatus: "approved" as const, rewardPayableMonth: finalPayableMonth, track: finalTrack, requestedTrack, pricingMode: finalPricingMode };
}

export async function voidReward(params: { consultationId: string; actorId: string; reason: string; allowed: ("requested" | "approved")[] }) {
  const leadRef = firestore.collection("consultationRequests").doc(params.consultationId);

  await firestore.runTransaction(async (tx) => {
    const leadSnap = await tx.get(leadRef);
    if (!leadSnap.exists) throw new TRPCError({ code: "NOT_FOUND", message: "상담 정보를 찾을 수 없습니다." });
    const lead = leadSnap.data() || {}; await assertRewardMonthOpen(tx, lead.rewardPayableMonth);
    let contractSnap: any = null, contractRef: any = null;
    if (lead.rewardContractNoKey) {
      contractRef = firestore.collection("rewardContractNos").doc(lead.rewardContractNoKey);
      contractSnap = await tx.get(contractRef);
    }
    if (!lead.rewardStatus || !params.allowed.includes(lead.rewardStatus)) {
      throw new TRPCError({ code: "CONFLICT", message: "이 상태에서는 처리할 수 없습니다(확정 이후는 정산 화면에서)" });
    }

    tx.update(leadRef, {
      rewardStatus: "void", rewardVoidReason: params.reason, rewardVoidedBy: params.actorId,
      rewardVoidedAt: new Date().toISOString(), rewardPricingMode: FieldValue.delete(),
      rewardPricingSnapshot: FieldValue.delete(), rewardContractItems: FieldValue.delete(),
    });

    if (contractRef && contractSnap?.exists && contractSnap.data()?.holderConsultationId === params.consultationId) {
      tx.update(contractRef, { status: "released", updatedAt: new Date() });
    }
  });

  return { rewardStatus: "void" as const };
}

function checkReason(r?: string) {
  const reason = r?.trim() ?? "";
  if (reason.length < 2 || reason.length > 200) throw new TRPCError({ code: "BAD_REQUEST", message: "사유는 2~200자로 입력하세요" });
  return reason;
}

export const rejectReward = (p: { consultationId: string; actorId: string; reason: string }) =>
  voidReward({ ...p, reason: checkReason(p.reason), allowed: ["requested"] });

export const cancelReward = (p: { consultationId: string; actorId: string; reason: string }) =>
  voidReward({ ...p, reason: checkReason(p.reason), allowed: ["requested", "approved"] });

export { listPendingRewards, getRewardForLead } from "./rewardLedgerRead.js";
