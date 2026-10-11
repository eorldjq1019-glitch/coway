import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, agentProcedure } from "../_core/trpc.js";
import { flagGuard } from "../_core/flagGuard.js";
import { BUSINESS_INFO_DEFAULTS } from "../../shared/businessInfoDefaults.js";
import { assertLeadAccessById } from "../leadAccessHelpers.js";
import { getSystemConfig } from "../db/admin.systemConfig.js";
import { decryptLeadContact } from "../db/leadCrypto.js";
import { createAuditLog } from "../db/auditLogs.js";
import { SMS_TEMPLATES, renderTemplate } from "../sms/smsTemplates.js";
import { checkAdAllowed, decorateAd, estimateCost } from "../sms/smsPolicy.js";
import { sendLeadSms, getNextAppointmentDate, type SolapiSmsConfig } from "../sms/smsSendService.js";

import { listFeatureFlags } from "../db/featureFlags.js";

const smsGuard = flagGuard("sms_send");

export const smsSendRouter = router({
  templates: agentProcedure
    .query(async () => {
      let flags;
      try {
        flags = await listFeatureFlags();
      } catch {
        return { enabled: false, message: "시스템 플래그 조회 실패", templates: [] };
      }
      const emergency = flags.find((f) => f.key === "emergency_killswitch");
      if (emergency?.isEnabled) {
        return { enabled: false, message: emergency.disabledMessage || "현재 긴급 서버 점검이 진행 중입니다.", templates: [] };
      }
      const smsFlag = flags.find((f) => f.key === "sms_send");
      if (!smsFlag || !smsFlag.isEnabled) {
        return { enabled: false, message: smsFlag?.disabledMessage || "해당 기능이 일시 비활성화되었습니다.", templates: [] };
      }
      return {
        enabled: true,
        message: null,
        templates: SMS_TEMPLATES.map((t) => ({ key: t.key, kind: t.kind, label: t.label })),
      };
    }),

  preview: agentProcedure
    .use(smsGuard)
    .input(
      z.object({
        consultationId: z.string().min(1),
        templateKey: z.string().min(1),
      })
    )
    .query(async ({ ctx, input }: { ctx: any; input: { consultationId: string; templateKey: string } }) => {
      const template = SMS_TEMPLATES.find((t) => t.key === input.templateKey);
      if (!template) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "존재하지 않는 템플릿입니다.",
        });
      }

      const lead = await assertLeadAccessById(input.consultationId, ctx.user);
      const decryptedLead = decryptLeadContact(lead, true);
      const cleanPhone = decryptedLead.phone.replace(/\D/g, "");
      const last4 = cleanPhone.slice(-4);

      const sysConfig = await getSystemConfig("solapi_sms");
      const config = (sysConfig?.valueJson || {}) as SolapiSmsConfig;

      const bizConfig = await getSystemConfig("business_info");
      const bizValue = (bizConfig?.valueJson || {}) as { companyName?: string };
      const companyName = bizValue.companyName || BUSINESS_INFO_DEFAULTS.companyName;

      const apptDateStr = await getNextAppointmentDate(input.consultationId, new Date());

      if (!config.apiKey || !config.apiSecret || !config.senderPhone) {
        let dummyBody = renderTemplate(template, {
          name: decryptedLead.name || "고객",
          date: apptDateStr,
          agent: ctx.user.name,
          company: companyName,
          phone: "01000000000",
        });
        if (template.kind === "ad") {
          dummyBody = `(광고)[${companyName}] ${dummyBody}\n무료수신거부 (미설정)`;
        }
        return {
          text: dummyBody,
          last4,
          cost: estimateCost(dummyBody),
          kind: template.kind,
          allowed: false,
          reason: "문자 발송 설정이 완료되지 않았습니다.",
        };
      }

      let allowed = true;
      let reason: string | undefined = undefined;

      if (template.kind === "ad") {
        if (!config.optOutNumber) {
          allowed = false;
          reason = "문자 발송 설정이 완료되지 않았습니다.";
        } else {
          const adCheck = checkAdAllowed(decryptedLead);
          if (!adCheck.ok) {
            allowed = false;
            const reasonMsgMap: Record<string, string> = {
              no_consent: "마케팅 동의가 없는 고객입니다.",
              opted_out: "마케팅 수신을 거부한 고객입니다.",
              consent_expired: "마케팅 동의가 2년 경과하여 만료되었습니다.",
              night: "야간 시간대(21:00~08:00)에는 광고 문자를 발송할 수 없습니다.",
            };
            reason = reasonMsgMap[adCheck.reason] || "광고 문자 발송 제한";
          }
        }
      }

      let body = renderTemplate(template, {
        name: decryptedLead.name || "고객",
        date: apptDateStr,
        agent: ctx.user.name,
        company: companyName,
        phone: config.senderPhone,
      });

      if (template.kind === "ad") {
        body = decorateAd(body, {
          company: companyName,
          optOutNumber: config.optOutNumber || "(미설정)",
        });
      }

      return {
        text: body,
        last4,
        cost: estimateCost(body),
        kind: template.kind,
        allowed,
        reason,
      };
    }),

  send: agentProcedure
    .use(smsGuard)
    .input(
      z.object({
        consultationId: z.string().min(1),
        templateKey: z.string().min(1),
        idempotencyKey: z.string().uuid(),
      })
    )
    .mutation(async ({ ctx, input }: { ctx: any; input: { consultationId: string; templateKey: string; idempotencyKey: string } }) => {
      const actor = {
        id: ctx.user.id || ctx.user.openId || "unknown",
        name: ctx.user.name || "상담원",
        role: ctx.user.role || "agent",
        openId: ctx.user.openId,
        branchId: ctx.user.branchId,
      };
      const result = await sendLeadSms({
        consultationId: input.consultationId,
        templateKey: input.templateKey,
        idempotencyKey: input.idempotencyKey,
        actor,
      });

      await createAuditLog({
        actorId: actor.id,
        action: "sms.send",
        entityType: "consultation",
        entityId: String(input.consultationId),
        afterJson: JSON.stringify({
          templateKey: input.templateKey,
          kind: result.kind,
          status: result.status,
          last4: result.last4,
        }),
      });

      return result;
    }),
});
