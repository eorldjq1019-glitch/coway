import { Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import { consultationDoc } from "./collections.js";
import { addCrmActivity } from "./crmActivities.js";
import { createAuditLog, getSystemConfig } from "./admin.js";
import { listOnDutyAgents } from "./attendance.js";
import { captureServerError } from "../_core/monitoring.js";
import { maskPhoneNumber } from "../../shared/pii.js";
import { maskDisplayName } from "./leadCrypto.js";
import { canStatusTransition } from "../../shared/consultationTransitions.js";
import { pickNextAvailableAgent } from "./assignCandidates.js";
import { assertAssignableUser } from "./assignableGuard.js";
import { ymdKst } from "../../shared/kst.js";

export type SmsTemplateType = "quote_schedule" | "missed_call" | "showroom_link";

export const SMS_TEMPLATES: Record<SmsTemplateType, { title: string; body: (name: string, url?: string) => string }> = {
  quote_schedule: {
    title: "방문 견적 일정 확정",
    body: (name) => `[코웨이] ${name} 고객님, 요청하신 방문 맞춤 견적 일정이 확정되었습니다. 전문 홈닥터가 방문 전 연락드리겠습니다.`,
  },
  missed_call: {
    title: "부재중 재통화 요청",
    body: (name) => `[코웨이] ${name} 고객님, 렌탈 상담 문의로 연락드렸으나 부재중이시어 문자 남깁니다. 편하신 시간에 회신 주시면 바로 안내드리겠습니다.`,
  },
  showroom_link: {
    title: "상품 둘러보기 링크",
    body: (name, url) => url
      ? `[코웨이] ${name} 고객님, 우리 집에 맞는 코웨이 렌탈 상품을 둘러보세요: ${url}`
      : `[코웨이] ${name} 고객님, 우리 집에 맞는 코웨이 렌탈 상품을 둘러보세요`,
  },
};

export async function dispatchNextAvailableAgent(branchId: string, consultationId: string): Promise<{
  assignedToUserId: string;
  assigneeName: string;
}> {
  const onDutyAgents = await listOnDutyAgents(branchId);
  const chosen = pickNextAvailableAgent(onDutyAgents || [], ymdKst());
  if (!chosen) throw new Error("배정할 수 있는 상담원이 없습니다(전원 휴가·점검 계정 제외).");
  await assertAssignableUser(chosen.openId);

  const docRef = consultationDoc(consultationId);
  const now = new Date();
  const patch = {
    assignedToUserId: chosen.openId, assigneeId: chosen.openId,
    assigneeName: chosen.name || "상담원",
    branchId,
    updatedAt: Timestamp.fromDate(now),
  };

  // 항목3: runTransaction 안에서 상태 검사 + 쓰기 (TOCTOU 방지)
  await firestore.runTransaction(async (tx) => {
    const snap = await tx.get(docRef);
    if (snap?.exists) {
      const curData = snap.data();
      const curStatus = curData?.status;
      const curStage = curData?.leadStage;
      if (
        curStatus === "cancelled" ||
        curStatus === "completed" ||
        curStage === "lost" ||
        curStage === "cancelled" ||
        !canStatusTransition(curStatus || "new", "contacted")
      ) {
        throw new Error("이미 취소되거나 완료된 상담은 배정할 수 없습니다.");
      }
    }
    tx.set(docRef, patch, { merge: true });
  });

  await addCrmActivity({
    consultationId,
    type: "note",
    actorId: "system-dispatcher",
    actorName: "스마트 배정 엔진",
    note: `[자동 배정] 출근 상담원 [${chosen.name || chosen.openId}]에게 균등 배정 완료 (당일 콜수: ${chosen.todayCallCount ?? 0}건)`,
    createdAt: now,
  });

  return {
    assignedToUserId: chosen.openId,
    assigneeName: chosen.name || "상담원",
  };
}


export async function prepareSmsTemplate(params: {
  consultationId: string;
  templateType: SmsTemplateType;
  actorId: string;
  actorName?: string | null;
  customerName: string;
  customerPhone: string;
}): Promise<{ text: string; phoneMasked: string; message: string }> {
  const template = SMS_TEMPLATES[params.templateType];
  if (!template) throw new Error("지원하지 않는 SMS 템플릿입니다.");

  let linkUrl: string | undefined;
  if (params.templateType === "showroom_link") {
    try {
      const cfg = await getSystemConfig("site_url");
      const base = (typeof cfg?.valueJson === "string" ? cfg.valueJson : (cfg?.valueJson as any)?.url)?.trim().replace(/\/$/, "");
      if (base) linkUrl = `${base}/?ref=consult`;
    } catch (err) {
      captureServerError(err);
    }
  }
  const body = template.body(params.customerName || "고객", linkUrl);
  const phoneMasked = params.customerPhone ? maskPhoneNumber(params.customerPhone) : "연락처 없음";
  const now = new Date();

  await addCrmActivity({
    consultationId: params.consultationId,
    type: params.templateType === "showroom_link" ? "quote_sent" : "call",
    actorId: params.actorId,
    actorName: params.actorName ?? "상담원",
    note: "문자 문구 생성(수동 발송)",
    createdAt: now,
  });

  await createAuditLog({
    actorId: params.actorId,
    action: "crm.prepare_sms_template",
    entityType: "consultation",
    entityId: params.consultationId,
    afterJson: {
      templateType: params.templateType,
      phoneMasked,
      preparedAt: now,
    },
  });

  return { text: body, phoneMasked, message: "문자 문구가 생성되었습니다. (수동 발송)" };
}

export async function dispatchLeadPostCreation(params: {
  id: string;
  name: string;
  phone: string;
  preferredChannel: string;
  marketingConsent: boolean;
  preferredAt: Date;
  planJson: any;
  referralCode?: string;
}): Promise<void> {
  const { createConsultationActivity, listUsers, createOperatorNotification, queueLeadAutomations, recordReferralUsage } = await import("../db.js");
  const { recordSyncFailure } = await import("./syncFailures.js");

  try {
    await createConsultationActivity({
      consultationId: params.id,
      type: "created",
      channel: "internal",
      body: "홈 투어에서 상담 신청이 접수되었습니다.",
      metadataJson: { preferredChannel: params.preferredChannel, marketingConsent: params.marketingConsent },
    });
  } catch (e: any) {
    await recordSyncFailure({ stage: "activity", consultationId: params.id, message: e?.message || String(e) });
  }

  try {
    await queueLeadAutomations(params.id);
  } catch (e: any) {
    await recordSyncFailure({ stage: "leadAutomations", consultationId: params.id, message: e?.message || String(e) });
  }

  try {
    const users = await listUsers();
    const ops = (Array.isArray(users) ? users : []).filter((u) => u.role === "agent" || u.role === "manager");
    await Promise.all(
      ops.map((op) =>
        createOperatorNotification({
          recipientId: op.openId, type: "new_consultation", title: "새 상담 신청",
          message: `${maskDisplayName(params.name)}님이 상담을 신청했습니다.`, entityType: "consultation", entityId: params.id,
        }).catch((e) => { captureServerError(e, { stage: "crmDispatcher.notifyOp", opId: op.openId }); })
      )
    );
  } catch (e: any) {
    await recordSyncFailure({ stage: "operatorNotify", consultationId: params.id, message: e?.message || String(e) });
  }

  if (params.referralCode) {
    try {
      const { validateReferralCode } = await import("../db.js");
      const validation = await validateReferralCode(params.referralCode);
      if (validation.valid) {
        await recordReferralUsage({
          referralCode: params.referralCode, consultationId: params.id, customerName: params.name,
          monthlyTotal: params.planJson?.monthlyTotal || 0, productIds: params.planJson?.productIds || [],
        });
      }
    } catch (e: any) {
      await recordSyncFailure({ stage: "referral", consultationId: params.id, message: e?.message || String(e) });
    }
  }
}
