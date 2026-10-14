import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { firebaseAgentProcedure } from "../_core/trpc.js";
import { consultationDoc, activitiesOf } from "../db/collections.js";
import { createAuditLog, validateReferralCode } from "../db.js";
import { encryptLeadField, computePhoneHash, maskDisplayName } from "../db/leadCrypto.js";
import { maskPhoneNumber } from "../../shared/pii.js";
import { normalizePhoneKr } from "../../shared/phoneNormalize.js";

import { normalizeRole } from "../_core/roles.js";
import { listOrganizationUnits } from "../db/business.org.js";
import { getUserByOpenId } from "../db/admin.users.js";
import { getSlaMinutes } from "../db/slaConfig.js";

export const manualConsultationInput = z.object({
  name: z.string().min(1).max(80),
  phone: z.string().min(8).max(32),
  inboundChannel: z.enum(["phone_inbound", "referral_personal", "ad_inquiry", "other"]).default("phone_inbound"),
  productId: z.string().optional(),
  productName: z.string().optional(),
  monthlyFee: z.number().int().nonnegative().optional(),
  preferredAt: z.string().datetime().optional(),
  initialNote: z.string().max(2000).optional(),
  assigneeId: z.string().optional(),
  assigneeName: z.string().optional(),
  branchId: z.string().min(1).max(64).nullable().optional(),
  /**
   * 소개해 준 파트너의 코드. 넣으면 이 건은 소개(referral) 갈래로 잡혀
   * 계약보다 낮은 단가로 정산된다.
   */
  referralCode: z.string().trim().min(1).max(32).optional(),
});

/**
 * 관리자 수기등록. 전화로 들어온 건이나 파트너가 번호만 넘긴 건을 직접 만든다.
 *
 * 라우터가 아니라 프로시저 하나라서 `server/routers/` 밖에 둔다.
 * 그 폴더의 파일은 전부 routers.ts에 등록된 라우터여야 한다(하네스 게이트).
 */
export const createManualConsultation = firebaseAgentProcedure
  .input(manualConsultationInput)
  .mutation(async ({ input, ctx }) => {
    const { Timestamp } = await import("firebase-admin/firestore");
    const now = new Date();
    const slaDueAt = new Date(now.getTime() + (await getSlaMinutes((input as any).priority)) * 60000);
    const docId = `manual-${crypto.randomUUID()}`;

    const actorId = ctx.user?.openId ?? "agent";
    const actorName = ctx.user?.name ?? ctx.user?.email ?? "상담원";
    const callerRole = normalizeRole(ctx.user?.role);
    const isMaster = callerRole === "president" || callerRole === "super_admin";
    let finalBranchId: string | null = null;

    if (isMaster) {
      if (typeof input.branchId === "string" && input.branchId.trim().length > 0) {
        const units = await listOrganizationUnits();
        const found = units.find(
          (u) => u.id === input.branchId && u.active === 1 && u.unitType === "branch"
        );
        if (!found) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "존재하지 않는 지점입니다." });
        }
        finalBranchId = found.id;
      } else {
        finalBranchId = null;
      }

      if (finalBranchId !== null && input.assigneeId) {
        const assignee = await getUserByOpenId(input.assigneeId);
        if (assignee?.branchId !== finalBranchId) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "선택한 지점 소속 상담원이 아닙니다." });
        }
      }
    } else {
      const userBranch = ctx.user?.branchId;
      if (!userBranch) {
        throw new TRPCError({ code: "FORBIDDEN", message: "소속 지점이 지정되지 않은 계정입니다." });
      }
      finalBranchId = userBranch;
    }

    // 없는 코드로 등록하면 정산 때 주인 없는 커미션이 생긴다. 먼저 막는다.
    const referralCode = input.referralCode?.trim() || null;
    if (referralCode) {
      const check = await validateReferralCode(referralCode);
      if (!check.valid) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "사용할 수 없는 파트너스 추천인 코드입니다." });
      }
      if (callerRole !== "manager" && callerRole !== "branch_manager" && !isMaster) {
        throw new TRPCError({ code: "FORBIDDEN", message: "소개 파트너 지정은 팀장 이상만 할 수 있습니다." });
      }
      if (!isMaster && check.branchId && check.branchId !== finalBranchId) {
        throw new TRPCError({ code: "FORBIDDEN", message: "다른 지점 파트너는 소개 파트너로 지정할 수 없습니다." });
      }
    }

    const rawPhone = input.phone.trim();
    const normPhone = normalizePhoneKr(rawPhone) || rawPhone;
    const phoneHash = computePhoneHash(normPhone);

    const consultationData = {
      name: encryptLeadField(input.name.trim()),
      customerName: encryptLeadField(input.name.trim()),
      phone: encryptLeadField(rawPhone),
      phoneHash,
      referralCode,
      // 수기등록은 파트너가 번호만 넘기고 상담은 본사가 한 건이다.
      referralTrack: referralCode ? "referral" : null,
      status: "new",
      leadStage: "new",
      priority: "normal",
      idempotencyKey: docId,
      slaDueAt: Timestamp.fromDate(slaDueAt),
      inboundChannel: input.inboundChannel,
      branchId: finalBranchId,
      assigneeId: input.assigneeId || actorId,
      assigneeName: input.assigneeName || actorName,
      preferredAt: input.preferredAt ? new Date(input.preferredAt) : now,
      planJson: {
        productId: input.productId || null,
        productName: input.productName || "전화 상담 접수",
        monthlyTotal: input.monthlyFee || 0,
      },
      createdAt: Timestamp.fromDate(now),
      updatedAt: Timestamp.fromDate(now),
    };

    await consultationDoc(docId).set(consultationData);

    // 첫 번째 CTI 통화 이력 자동 적재
    const initialMemo = input.initialNote?.trim() || "전화 인입 신규 고객 등록 완료";
    await activitiesOf(docId).add({
      consultationId: docId,
      type: "call",
      actorId,
      actorName,
      note: `[전화 상담 인입] ${initialMemo}`,
      createdAt: Timestamp.fromDate(now),
    });

    await createAuditLog({
      actorId,
      actorEmail: ctx.user?.email ?? null,
      action: "consultation.manual_create",
      entityType: "consultation",
      entityId: docId,
      afterJson: {
        name: maskDisplayName(input.name.trim()),
        phone: maskPhoneNumber(rawPhone),
        channel: input.inboundChannel,
        branchId: finalBranchId,
        referralCode,
        referralTrack: referralCode ? "referral" : null,
      },
    });

    return { success: true, id: docId };
  });
