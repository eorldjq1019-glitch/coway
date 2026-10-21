import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { firebaseAgentProcedure } from "../_core/trpc.js";
import { consultationDoc, activitiesOf } from "../db/collections.js";
import { createAuditLog, validateReferralCode } from "../db.js";
import { txAuditLog } from "../db/txAudit.js";
import { requestHash } from "../db/requestHash.js";
import { encryptLeadField, computePhoneHash, maskDisplayName } from "../db/leadCrypto.js";
import { maskPhoneNumber } from "../../shared/pii.js";
import { normalizePhoneKr } from "../../shared/phoneNormalize.js";
import { normalizeRole, ROLE_RANK } from "../_core/roles.js";
import { getOrganizationUnitFresh } from "../db/business.org.js";
import { getUserByOpenId } from "../db/admin.users.js";
import { assertAssignableUser } from "../db/assignableGuard.js";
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
  referralCode: z.string().trim().min(1).max(32).optional(),
  requestId: z.string().uuid().optional(),
});

export const createManualConsultation = firebaseAgentProcedure
  .input(manualConsultationInput)
  .mutation(async ({ input, ctx }) => {
    const { Timestamp } = await import("firebase-admin/firestore");
    const now = new Date();
    const slaDueAt = new Date(now.getTime() + (await getSlaMinutes((input as any).priority)) * 60000);

    const actorId = ctx.user?.openId ?? "agent";
    const actorName = ctx.user?.name ?? ctx.user?.email ?? "상담원";
    const callerRole = normalizeRole(ctx.user?.role);
    const isMaster = callerRole === "president" || callerRole === "super_admin";
    const isManagerOrAbove = (ROLE_RANK[callerRole] ?? 0) >= (ROLE_RANK.manager ?? 2);

    if (!isManagerOrAbove && input.assigneeId && input.assigneeId !== actorId) {
      throw new TRPCError({
        code: "FORBIDDEN",
        message: "담당자 지정·변경은 팀장 이상만 할 수 있습니다.",
      });
    }
    let finalBranchId: string | null = null;

    if (isMaster) {
      if (typeof input.branchId === "string" && input.branchId.trim().length > 0) {
        const found = await getOrganizationUnitFresh(input.branchId);
        if (!found || found.active !== 1 || found.unitType !== "branch") throw new TRPCError({ code: "BAD_REQUEST", message: "존재하지 않는 지점입니다." });
        finalBranchId = found.id;
      } else {
        finalBranchId = null;
      }
      if (input.assigneeId) {
        await assertAssignableUser(input.assigneeId);
      }
      if (finalBranchId !== null && input.assigneeId) {
        const assignee = await getUserByOpenId(input.assigneeId);
        if (assignee?.branchId !== finalBranchId) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "선택한 지점 소속 상담원이 아닙니다." });
        }
      }
    } else {
      const userBranch = ctx.user?.branchId;
      if (!userBranch) throw new TRPCError({ code: "FORBIDDEN", message: "소속 지점이 지정되지 않은 계정입니다." });
      finalBranchId = userBranch;
    }

    const referralCode = input.referralCode?.trim() || null;
    if (referralCode) {
      const check = await validateReferralCode(referralCode);
      if (!check.valid) throw new TRPCError({ code: "BAD_REQUEST", message: "사용할 수 없는 파트너스 추천인 코드입니다." });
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

    const baseData = {
      name: encryptLeadField(input.name.trim()),
      customerName: encryptLeadField(input.name.trim()),
      phone: encryptLeadField(rawPhone),
      phoneHash,
      referralCode,
      referralTrack: referralCode ? "referral" : null,
      status: "new",
      leadStage: "new",
      priority: "normal",
      slaDueAt: Timestamp.fromDate(slaDueAt),
      inboundChannel: input.inboundChannel,
      branchId: finalBranchId,
      assigneeId: isManagerOrAbove ? (input.assigneeId || actorId) : actorId,
      assigneeName: isManagerOrAbove ? (input.assigneeName || actorName) : actorName,
      preferredAt: input.preferredAt ? new Date(input.preferredAt) : now,
      planJson: {
        productId: input.productId || null,
        productName: input.productName || "전화 상담 접수",
        monthlyTotal: input.monthlyFee || 0,
      },
      createdAt: Timestamp.fromDate(now),
      updatedAt: Timestamp.fromDate(now),
    };

    const initialMemo = input.initialNote?.trim() || "전화 인입 신규 고객 등록 완료";

    if (input.requestId) {
      const docId = `manual-${input.requestId}`;
      const { requestId: _reqId, ...restInput } = input;
      const currentHash = requestHash(restInput);
      const docRef = consultationDoc(docId);
      const { firestore } = await import("../_core/firestore.js");

      return await firestore.runTransaction(async (tx) => {
        const snap = await tx.get(docRef);
        if (snap.exists) {
          const data = snap.data();
          if (data?.requestCreatedBy !== actorId) {
            throw new TRPCError({ code: "CONFLICT", message: "CONFLICT: requestId 재시도의 본문 내용이 기존 상담 접수와 일치하지 않습니다." });
          }
          if (data?.requestHash === currentHash) {
            return { success: true, id: docId, duplicate: true };
          }
          throw new TRPCError({ code: "CONFLICT", message: "CONFLICT: requestId 재시도의 본문 내용이 기존 상담 접수와 일치하지 않습니다." });
        }

        tx.create(docRef, { ...baseData, idempotencyKey: docId, requestHash: currentHash, requestCreatedBy: actorId });
        tx.create(activitiesOf(docId).doc("created"), {
          consultationId: docId, type: "call", actorId, actorName,
          note: `[전화 상담 인입] ${initialMemo}`, createdAt: Timestamp.fromDate(now),
        });
        txAuditLog(tx, `manual_${input.requestId}`, {
          actorId, actorEmail: ctx.user?.email ?? null, action: "consultation.manual_create",
          entityType: "consultation", entityId: docId,
          afterJson: {
            name: maskDisplayName(input.name.trim()), phone: maskPhoneNumber(rawPhone),
            channel: input.inboundChannel, branchId: finalBranchId, referralCode, referralTrack: referralCode ? "referral" : null,
          },
        });
        return { success: true, id: docId };
      });
    }

    const docId = `manual-${crypto.randomUUID()}`;
    await consultationDoc(docId).set({ ...baseData, idempotencyKey: docId });
    await activitiesOf(docId).add({
      consultationId: docId, type: "call", actorId, actorName,
      note: `[전화 상담 인입] ${initialMemo}`, createdAt: Timestamp.fromDate(now),
    });
    await createAuditLog({
      actorId, actorEmail: ctx.user?.email ?? null, action: "consultation.manual_create",
      entityType: "consultation", entityId: docId,
      afterJson: {
        name: maskDisplayName(input.name.trim()), phone: maskPhoneNumber(rawPhone),
        channel: input.inboundChannel, branchId: finalBranchId, referralCode, referralTrack: referralCode ? "referral" : null,
      },
    });
    return { success: true, id: docId };
  });
