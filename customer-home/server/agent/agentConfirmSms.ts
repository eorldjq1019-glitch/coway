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

const DEFAULT_SITE_URL = "https://coway.cowaygoodlife.kr", AGENT_CONFIRM_SMS_ACTION = "agent_confirm_sms";

export interface SendAgentConfirmSmsParams { consultationId: string; phone: string; rawToken: string; }
export interface SendAgentConfirmSmsResult { status: "sent" | "failed" | "held"; reason?: string; errorCode?: string; }

function parseNum(raw: any, def: number): number {
  const n = typeof raw === "number" ? raw : typeof raw === "object" && raw !== null ? raw.hourlyMax ?? raw.max ?? raw.budget ?? raw.limit ?? raw.value : Number(raw);
  return typeof n === "number" && Number.isFinite(n) && n > 0 ? Math.floor(n) : def;
}

function cleanErrorCode(raw: unknown): string | undefined {
  const c = typeof raw === "string" ? raw.trim() : "";
  return /^[A-Za-z0-9_.-]{1,40}$/.test(c) && /[A-Za-z]/.test(c) && !/\d{7,}/.test(c) ? c : undefined;
}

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

  let status: "sent" | "failed" | "held" = "held", reason: string | undefined;
  let errorCode: string | undefined, messageId: string | undefined, providerName: string | undefined;

  async function finish(): Promise<SendAgentConfirmSmsResult> {
    try {
      if (consultationId) {
        await firestore.collection("consultationRequests").doc(consultationId).set({
          confirmSmsStatus: status, confirmSmsAt: new Date(),
          ...(reason ? { confirmSmsReason: reason } : {}),
          ...(errorCode ? { confirmSmsErrorCode: errorCode } : {}),
          ...(messageId ? { confirmSmsMessageId: messageId } : {}),
        }, { merge: true });
      }
    } catch (e) {
      captureServerError(e, { stage: "agentConfirmSms.updateDoc" });
    }
    try {
      await createAuditLog({
        actorId: "system", action: AGENT_CONFIRM_SMS_ACTION, entityType: "consultation",
        entityId: consultationId || null,
        afterJson: {
          status, phoneHash, bodyHash,
          ...(reason ? { reason } : {}), ...(errorCode ? { errorCode } : {}),
          ...(providerName ? { provider: providerName } : {}), ...(messageId ? { messageId } : {}),
        },
      });
    } catch (e) {
      captureServerError(e, { stage: "agentConfirmSms.auditLog" });
    }
    return { status, ...(reason ? { reason } : {}), ...(errorCode ? { errorCode } : {}) };
  }

  try {
    // 1. 플래그 조회: 꺼짐 또는 실패 시 held("flag_off")
    let flagEnabled = false;
    try {
      flagEnabled = Boolean((await listFeatureFlags()).find((x) => x.key === "agent_confirm_sms")?.isEnabled);
    } catch (e) {
      captureServerError(e, { stage: "agentConfirmSms.featureFlag" });
    }
    if (!flagEnabled) {
      status = "held"; reason = "flag_off"; return await finish();
    }

    // 2. 공급자 준비(cfg.ready) — 미준비면 어떤 한도도 소모하지 않음
    const cfg = await loadSmsProviderConfig();
    providerName = cfg.provider;
    if (!cfg.ready) {
      status = "held"; reason = "provider_not_ready"; return await finish();
    }

    // 3. 잠금 확인 — 급증 잠금 시각 전에는 held("surge_locked")(한도 소모 없이 바로)
    const todayKey = ymdKst();
    const budgetRef = firestore.collection("agentSmsBudget").doc(todayKey);
    const surgeRef = firestore.collection("agentSmsBudget").doc("_surge");
    try {
      const lockSnap = await surgeRef.get();
      if (lockSnap.exists) {
        const rawUntil = lockSnap.data()?.surgeLockedUntil;
        const until = rawUntil?.toDate ? rawUntil.toDate() : rawUntil ? new Date(rawUntil) : null;
        if (until && until.getTime() > Date.now()) {
          status = "held"; reason = "surge_locked"; return await finish();
        }
      }
    } catch (e) {
      captureServerError(e, { stage: "agentConfirmSms.checkLock" });
    }

    // 4. 번호당 하루 3통: agentsms:phone: (접수 한도 agent:phone: 과 분리)
    const phoneLimit = await checkRateGuardLimit(`agentsms:phone:${phoneHash}`, 3, 86400_000);
    if (!phoneLimit.allowed) {
      status = "held"; reason = "phone_limit"; return await finish();
    }

    // 5. 시간 상한 점검 (기본 20)
    let hourlyMax = 20;
    try {
      hourlyMax = parseNum((await getSystemConfig("agent_sms_hourly_max"))?.valueJson, 20);
    } catch (e) {
      captureServerError(e, { stage: "agentConfirmSms.hourlyMaxConfig" });
    }
    const hourLimit = await checkRateGuardLimit("agentsms:site:hour", hourlyMax, 3600_000);
    const isSurge = !hourLimit.allowed;

    // 6. 사이트 하루 예산 (같은 예산 tx 안에서 급증 잠금 기록)
    let budget = 100;
    try {
      budget = parseNum((await getSystemConfig("agent_sms_daily_budget"))?.valueJson, 100);
    } catch (e) {
      captureServerError(e, { stage: "agentConfirmSms.budgetConfig" });
    }

    const budgetRes = await firestore.runTransaction(async (tx) => {
      const [snap, surgeSnap] = await Promise.all([tx.get(budgetRef), tx.get(surgeRef)]);
      const d = snap.exists ? snap.data() : null, sd = surgeSnap.exists ? surgeSnap.data() : null;
      let prevUntil: Date | null = null;
      if (sd?.surgeLockedUntil) {
        prevUntil = sd.surgeLockedUntil?.toDate ? sd.surgeLockedUntil.toDate() : new Date(sd.surgeLockedUntil);
      }
      const isCurrentlyLocked = Boolean(prevUntil && prevUntil.getTime() > Date.now());

      if (isSurge) {
        const surgeLockedUntil = new Date(Date.now() + 30 * 60 * 1000);
        tx.set(surgeRef, { surgeLockedUntil, alertedAt: new Date(), updatedAt: new Date() }, { merge: true });
        return { allowed: false, isSurge: true, shouldAlertSurge: !isCurrentlyLocked, shouldAlertBudget: false };
      }

      const count = typeof d?.count === "number" ? d.count : 0;
      const alerted = Boolean(d?.alerted);
      if (count < budget) {
        tx.set(budgetRef, { count: count + 1, budget, alerted, updatedAt: new Date() }, { merge: true });
        return { allowed: true, isSurge: false, shouldAlertSurge: false, shouldAlertBudget: false };
      }
      if (!alerted) {
        tx.set(budgetRef, { count, budget, alerted: true, updatedAt: new Date() }, { merge: true });
      }
      return { allowed: false, isSurge: false, shouldAlertSurge: false, shouldAlertBudget: !alerted };
    });

    if (budgetRes.shouldAlertSurge) {
      await createNotification({
        type: "system", title: "에이전트 확인 문자 급증 — 30분 잠금",
        message: "에이전트 확인 문자 급증으로 30분간 발송이 잠금되었습니다.",
        targetRoles: ["president", "super_admin"],
      }).catch((e) => captureServerError(e, { stage: "agentConfirmSms.surgeAlert" }));
    }

    if (budgetRes.isSurge) { status = "held"; reason = "surge"; return await finish(); }
    if (budgetRes.shouldAlertBudget) {
      await createNotification({
        type: "system", title: "에이전트 확인 문자 하루 예산 초과",
        message: `에이전트 확인 문자 하루 예산(${budget}건)을 초과하여 발송이 보류되었습니다.`,
        targetRoles: ["president", "super_admin"],
      }).catch((e) => captureServerError(e, { stage: "agentConfirmSms.budgetAlert" }));
    }
    if (!budgetRes.allowed) { status = "held"; reason = "site_budget"; return await finish(); }

    // 7. SMS 공급자 발송 (오류 원문 저장 금지: captureServerError 로만)
    try {
      const sendRes = await sendViaProvider(cfg, { to: phone, text: body }, deps);
      if (sendRes.ok) {
        status = "sent"; messageId = sendRes.messageId;
      } else {
        status = "failed"; reason = "provider_error";
        errorCode = cleanErrorCode(sendRes.error);
        captureServerError(new Error(sendRes.error || "provider_send_failed"), {
          stage: "agentConfirmSms.send", provider: providerName, errorCode,
        });
      }
    } catch (err: any) {
      status = "failed"; reason = "provider_error";
      errorCode = cleanErrorCode(err?.code);
      captureServerError(err, { stage: "agentConfirmSms.sendException", provider: providerName, errorCode });
    }
    return await finish();
  } catch (err: any) {
    captureServerError(err, { stage: "agentConfirmSms.unhandled" });
    status = "failed"; reason = "unhandled_error"; return await finish();
  }
}
