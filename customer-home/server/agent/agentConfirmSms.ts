import crypto from "crypto";
import { firestore } from "../_core/firestore.js";
import { ENV } from "../_core/env.js";
import { captureServerError } from "../_core/monitoring.js";
import { listFeatureFlags } from "../db/featureFlags.js";
import { checkRateGuardLimit, hashPhoneNumber } from "../db/rateGuard.js";
import { getSystemConfig } from "../db/admin.systemConfig.js";
import { createNotification } from "../db/notifications.js";
import { createAuditLog } from "../db/auditLogs.js";
import { loadSmsProviderConfig, sendViaProvider, type SmsSendDeps } from "../sms/smsProvider.js";
import { ymdKst } from "../../shared/kst.js";

const DEFAULT_SITE_URL = "https://coway.cowaygoodlife.kr";

export interface SendAgentConfirmSmsParams { consultationId: string; phone: string; rawToken: string; }
export interface SendAgentConfirmSmsResult { status: "sent" | "failed" | "held"; reason?: string; }

export async function sendAgentConfirmSms(
  params: SendAgentConfirmSmsParams,
  deps: SmsSendDeps = {}
): Promise<SendAgentConfirmSmsResult> {
  const { consultationId, phone, rawToken } = params;
  const phoneHash = hashPhoneNumber(phone);

  const origin = (ENV.canonicalOrigin?.trim() || DEFAULT_SITE_URL).replace(/\/+$/, "");
  const link = `${origin}/confirm/${rawToken}`;
  const body = `[코웨이 공식대리점] AI 도우미가 회원님 대신 렌탈 상담을 신청했습니다. 본인 요청이면 72시간 안에 눌러 주세요: ${link} 아니면 무시하세요(자동 삭제).`;
  const bodyHash = crypto.createHash("sha256").update(body).digest("hex");

  let status: "sent" | "failed" | "held" = "held";
  let reason: string | undefined;
  let messageId: string | undefined;
  let providerName: string | undefined;

  async function finish(): Promise<SendAgentConfirmSmsResult> {
    try {
      if (consultationId) {
        const docUpdate: Record<string, any> = {
          confirmSmsStatus: status,
          confirmSmsAt: new Date(),
        };
        if (reason) docUpdate.confirmSmsReason = reason;
        if (messageId) docUpdate.confirmSmsMessageId = messageId;
        await firestore.collection("consultationRequests").doc(consultationId).set(docUpdate, { merge: true });
      }
    } catch (e) {
      captureServerError(e, { stage: "agentConfirmSms.updateDoc" });
    }

    try {
      const afterJson: Record<string, any> = {
        status,
        phoneHash,
        bodyHash,
      };
      if (reason) afterJson.reason = reason;
      if (providerName) afterJson.provider = providerName;
      if (messageId) afterJson.messageId = messageId;

      await createAuditLog({
        actorId: "system",
        action: "agent_confirm_sms",
        entityType: "consultation",
        entityId: consultationId || null,
        afterJson,
      });
    } catch (e) {
      captureServerError(e, { stage: "agentConfirmSms.auditLog" });
    }

    return { status, ...(reason ? { reason } : {}) };
  }

  try {
    // 1. 플래그 조회: 꺼짐 또는 실패 시 held("flag_off")
    let flagEnabled = false;
    try {
      const flags = await listFeatureFlags();
      const f = flags.find((x) => x.key === "agent_confirm_sms");
      flagEnabled = Boolean(f?.isEnabled);
    } catch {
      flagEnabled = false;
    }
    if (!flagEnabled) {
      status = "held";
      reason = "flag_off";
      return await finish();
    }

    // 2. 번호당 하루 3통: agentsms:phone: (접수 한도 agent:phone: 과 분리)
    const phoneLimit = await checkRateGuardLimit(`agentsms:phone:${phoneHash}`, 3, 86400_000);
    if (!phoneLimit.allowed) {
      status = "held";
      reason = "phone_limit";
      return await finish();
    }

    // 3. 사이트 하루 예산 (agentSmsBudget 컬렉션 일자별 tx 카운터)
    let budget = 100;
    try {
      const cfg = await getSystemConfig("agent_sms_daily_budget");
      const raw = cfg?.valueJson as any;
      const num =
        typeof raw === "number"
          ? raw
          : typeof raw === "object" && raw !== null
          ? raw.budget ?? raw.limit ?? raw.value
          : Number(raw);
      if (typeof num === "number" && Number.isFinite(num) && num > 0) {
        budget = Math.floor(num);
      }
    } catch {
      budget = 100;
    }

    const todayKey = ymdKst();
    const budgetRef = firestore.collection("agentSmsBudget").doc(todayKey);
    const budgetRes = await firestore.runTransaction(async (tx) => {
      const snap = await tx.get(budgetRef);
      let count = 0;
      let alerted = false;
      if (snap.exists) {
        const d = snap.data();
        count = typeof d?.count === "number" ? d.count : 0;
        alerted = Boolean(d?.alerted);
      }
      if (count < budget) {
        tx.set(budgetRef, { count: count + 1, budget, alerted, updatedAt: new Date() }, { merge: true });
        return { allowed: true, shouldAlert: false };
      }
      const shouldAlert = !alerted;
      if (shouldAlert) {
        tx.set(budgetRef, { count, budget, alerted: true, updatedAt: new Date() }, { merge: true });
      }
      return { allowed: false, shouldAlert };
    });

    if (budgetRes.shouldAlert) {
      await createNotification({
        type: "system",
        title: "에이전트 확인 문자 하루 예산 초과",
        message: `에이전트 확인 문자 하루 예산(${budget}건)을 초과하여 발송이 보류되었습니다.`,
        targetRoles: ["president", "super_admin"],
      }).catch(() => {});
    }

    if (!budgetRes.allowed) {
      status = "held";
      reason = "site_budget";
      return await finish();
    }

    // 6. SMS 공급자 발송 (cfg.ready 검사 및 sendViaProvider 호출)
    const cfg = await loadSmsProviderConfig();
    providerName = cfg.provider;
    if (!cfg.ready) {
      status = "held";
      reason = "provider_not_ready";
      return await finish();
    }

    try {
      const sendRes = await sendViaProvider(cfg, { to: phone, text: body }, deps);
      if (sendRes.ok) {
        status = "sent";
        messageId = sendRes.messageId;
      } else {
        status = "failed";
        reason = sendRes.error || "send_failed";
      }
    } catch (err: any) {
      status = "failed";
      reason = err?.message || String(err);
    }

    return await finish();
  } catch (err: any) {
    status = "failed";
    reason = err?.message || String(err);
    return await finish();
  }
}
