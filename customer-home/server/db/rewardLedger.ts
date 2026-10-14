import { TRPCError } from "@trpc/server";
import { FieldValue } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import { normalizeRole } from "../_core/roles.js";
import { monthKeyKst, ymdKst } from "../../shared/kst.js";
import { normalizeContractNo, contractNoKey, contractNoLast4 } from "../../shared/rewardContractNo.js";
import { decryptLeadContact, maskDisplayName } from "./leadCrypto.js";
import { isPartnerApplicantDoc } from "./partnerPortal.js";

export const REWARD_ELIGIBLE_STAGES = ["won", "contract-sent", "install-scheduled", "installed"] as const;

export function deriveRewardTrack(d: any): "contract" | "referral" | null {
  if (!d || isPartnerApplicantDoc(d)) return null;
  if (d.rewardTrack === "contract" || d.rewardTrack === "referral") return d.rewardTrack;
  if (!d.referralCode) return null;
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

export async function requestReward(params: { consultationId: string; contractNoRaw: string; contractDate: string; actorId: string }) {
  const normalized = normalizeContractNo(params.contractNoRaw);
  if (!normalized) throw new TRPCError({ code: "BAD_REQUEST", message: "계약번호는 영문·숫자 6~30자로 입력하세요" });
  checkContractDate(params.contractDate);

  const key = contractNoKey(normalized);
  const leadRef = firestore.collection("consultationRequests").doc(params.consultationId);
  const contractRef = firestore.collection("rewardContractNos").doc(key);

  await firestore.runTransaction(async (tx) => {
    const [leadSnap, contractSnap] = await Promise.all([tx.get(leadRef), tx.get(contractRef)]);
    if (!leadSnap.exists) throw new TRPCError({ code: "NOT_FOUND", message: "상담 정보를 찾을 수 없습니다." });
    const lead = leadSnap.data() || {};
    const track = deriveRewardTrack(lead);
    if (!track) throw new TRPCError({ code: "BAD_REQUEST", message: "추천 코드가 없는 상담은 보상 대상이 아닙니다" });
    if (!lead.leadStage || !(REWARD_ELIGIBLE_STAGES as readonly string[]).includes(lead.leadStage)) {
      throw new TRPCError({ code: "PRECONDITION_FAILED", message: "계약 완료 이후 단계에서만 신청할 수 있습니다" });
    }
    if (lead.rewardStatus && lead.rewardStatus !== "void") {
      throw new TRPCError({ code: "CONFLICT", message: "이미 보상이 진행 중인 상담입니다" });
    }
    if (contractSnap.exists && contractSnap.data()?.status === "held") {
      throw new TRPCError({ code: "CONFLICT", message: "이미 다른 상담에 쓰인 계약번호입니다" });
    }

    tx.set(contractRef, { normalized, holderConsultationId: params.consultationId, status: "held", updatedAt: new Date() });
    tx.update(leadRef, {
      rewardTrack: track, rewardStatus: "requested",
      rewardContractNo: normalized, rewardContractNoKey: key,
      rewardContractDate: params.contractDate, rewardContractMonth: params.contractDate.slice(0, 7),
      rewardRequestedBy: params.actorId, rewardRequestedAt: new Date().toISOString(),
      rewardVoidReason: FieldValue.delete(), rewardVoidedBy: FieldValue.delete(), rewardVoidedAt: FieldValue.delete(),
      rewardApprovedBy: FieldValue.delete(), rewardApprovedAt: FieldValue.delete(), rewardPayableMonth: FieldValue.delete(),
    });
  });

  return { rewardStatus: "requested" as const };
}

export async function approveReward(params: { consultationId: string; actorId: string; actorRole?: string | null }) {
  const leadRef = firestore.collection("consultationRequests").doc(params.consultationId);
  const nowMonth = monthKeyKst();
  const [y, m] = nowMonth.split("-").map(Number);
  const nextMonth = `${m === 12 ? y + 1 : y}-${String(m === 12 ? 1 : m + 1).padStart(2, "0")}`;
  let finalPayableMonth = "";

  await firestore.runTransaction(async (tx) => {
    const leadSnap = await tx.get(leadRef);
    if (!leadSnap.exists) throw new TRPCError({ code: "NOT_FOUND", message: "상담 정보를 찾을 수 없습니다." });
    const lead = leadSnap.data() || {};
    const contractMonth = lead.rewardContractMonth || lead.rewardContractDate?.slice(0, 7) || nowMonth;

    const [cSnap, nSnap, xSnap] = await Promise.all([
      tx.get(firestore.collection("settlements").doc(contractMonth)),
      tx.get(firestore.collection("settlements").doc(nowMonth)),
      tx.get(firestore.collection("settlements").doc(nextMonth)),
    ]);

    if (lead.rewardStatus !== "requested") throw new TRPCError({ code: "CONFLICT", message: "승인 대기 상태가 아닙니다" });
    if (!lead.leadStage || !(REWARD_ELIGIBLE_STAGES as readonly string[]).includes(lead.leadStage)) {
      throw new TRPCError({ code: "PRECONDITION_FAILED", message: "계약 완료 이후 단계가 아닙니다(취소됐다면 반려하세요)" });
    }
    if (params.actorId && params.actorId === lead.rewardRequestedBy && normalizeRole(params.actorRole) !== "president") {
      throw new TRPCError({ code: "FORBIDDEN", message: "신청한 사람은 승인할 수 없습니다" });
    }

    const statuses: Record<string, string | undefined> = {
      [contractMonth]: cSnap.data()?.status, [nowMonth]: nSnap.data()?.status, [nextMonth]: xSnap.data()?.status,
    };
    finalPayableMonth = resolvePayableMonth(contractMonth, nowMonth, statuses);

    tx.update(leadRef, {
      rewardStatus: "approved", rewardPayableMonth: finalPayableMonth,
      rewardApprovedBy: params.actorId, rewardApprovedAt: new Date().toISOString(),
    });
  });

  return { rewardStatus: "approved" as const, rewardPayableMonth: finalPayableMonth };
}

export async function voidReward(params: { consultationId: string; actorId: string; reason: string; allowed: ("requested" | "approved")[] }) {
  const leadRef = firestore.collection("consultationRequests").doc(params.consultationId);

  await firestore.runTransaction(async (tx) => {
    const leadSnap = await tx.get(leadRef);
    if (!leadSnap.exists) throw new TRPCError({ code: "NOT_FOUND", message: "상담 정보를 찾을 수 없습니다." });
    const lead = leadSnap.data() || {};
    let contractSnap: any = null;
    let contractRef: any = null;
    if (lead.rewardContractNoKey) {
      contractRef = firestore.collection("rewardContractNos").doc(lead.rewardContractNoKey);
      contractSnap = await tx.get(contractRef);
    }

    if (!lead.rewardStatus || !params.allowed.includes(lead.rewardStatus)) {
      throw new TRPCError({ code: "CONFLICT", message: "이 상태에서는 처리할 수 없습니다(확정 이후는 정산 화면에서)" });
    }

    tx.update(leadRef, {
      rewardStatus: "void", rewardVoidReason: params.reason,
      rewardVoidedBy: params.actorId, rewardVoidedAt: new Date().toISOString(),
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

export async function rejectReward(params: { consultationId: string; actorId: string; reason: string }) {
  return voidReward({ ...params, reason: checkReason(params.reason), allowed: ["requested"] });
}

export async function cancelReward(params: { consultationId: string; actorId: string; reason: string }) {
  return voidReward({ ...params, reason: checkReason(params.reason), allowed: ["requested", "approved"] });
}

export async function listPendingRewards(branchId?: string) {
  const snap = await firestore.collection("consultationRequests").where("rewardStatus", "==", "requested").limit(300).get();
  const items = snap.docs
    .map((doc) => ({ id: doc.id, data: doc.data() || {} }))
    .filter(({ data }) => (branchId ? data.branchId === branchId : true))
    .map(({ id, data }) => {
      const contact = decryptLeadContact(data, false);
      const reqAt = data.rewardRequestedAt;
      const requestedAt = typeof reqAt === "string" ? reqAt : reqAt?.toDate?.()?.toISOString() ?? (reqAt ? new Date(reqAt).toISOString() : "");
      return {
        consultationId: id, customerName: maskDisplayName(contact.name || ""),
        referralCode: data.referralCode ?? null, rewardTrack: data.rewardTrack,
        contractNoLast4: data.rewardContractNo ? contractNoLast4(data.rewardContractNo) : "",
        rewardContractDate: data.rewardContractDate ?? null, rewardRequestedBy: data.rewardRequestedBy ?? null,
        rewardRequestedAt: requestedAt, leadStage: data.leadStage ?? null, branchId: data.branchId ?? null,
      };
    });

  items.sort((a, b) => (a.rewardRequestedAt || "").localeCompare(b.rewardRequestedAt || ""));
  return items;
}

export function getRewardForLead(lead: any) {
  const stage = lead?.leadStage;
  return {
    track: deriveRewardTrack(lead),
    eligibleStage: Boolean(stage && (REWARD_ELIGIBLE_STAGES as readonly string[]).includes(stage)),
    rewardStatus: lead?.rewardStatus ?? null,
    contractNoLast4: lead?.rewardContractNo ? contractNoLast4(lead.rewardContractNo) : null,
    rewardContractDate: lead?.rewardContractDate ?? null, rewardContractMonth: lead?.rewardContractMonth ?? null,
    rewardPayableMonth: lead?.rewardPayableMonth ?? null, rewardRequestedBy: lead?.rewardRequestedBy ?? null,
    rewardApprovedBy: lead?.rewardApprovedBy ?? null, rewardVoidReason: lead?.rewardVoidReason ?? null,
  };
}
