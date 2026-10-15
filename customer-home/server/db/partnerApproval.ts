import crypto from "crypto";
import { approveConsultationAsPartner, createAuditLog } from "../db.js";
import { generatePartnerPortalToken, recordPortalToken } from "./partnerPortal.js";
import { consultationDoc } from "./collections.js";
import { preparePartnerPortalSms } from "../../shared/consultationCore.js";

export interface ApprovePartnerWithPortalParams {
  consultationId: string;
  branchId?: string;
  actorId?: string;
  actorEmail?: string | null;
  mode?: "manual" | "auto";
  enabledAt?: Date;
}

export interface ApprovePartnerWithPortalResult {
  success: boolean;
  referralCode: string;
  code: string;
  branchId?: string;
  partnerName?: string;
  newlyApproved: boolean;
  skippedReason?: string;
  portalToken: string;
  portalUrl: string;
  smsText: string;
}

export async function approvePartnerWithPortal(
  params: ApprovePartnerWithPortalParams
): Promise<ApprovePartnerWithPortalResult> {
  const result = await approveConsultationAsPartner(params.consultationId, {
    mode: params.mode,
    enabledAt: params.enabledAt,
  });

  const partnerCode = (result as any).referralCode || (result as any).code || "";
  const bId = params.branchId || (result as any).branchId || "main";
  const partnerName = (result as any).partnerName || "세컨드잡 회원";

  const consultDocRef = consultationDoc(params.consultationId);
  const consultSnap = typeof consultDocRef?.get === "function" ? await consultDocRef.get() : null;
  const consultData = consultSnap?.data ? (consultSnap.data() ?? {}) : {};

  let jti = consultData.partnerPortalJti as string | undefined;
  const isNewlyApproved = (result as any).newlyApproved === true || (params.mode === "manual" && (result as any).newlyApproved !== false);

  if (isNewlyApproved) {
    jti = crypto.randomUUID();
    const exp = Math.floor(Date.now() / 1000) + 30 * 24 * 60 * 60;
    await recordPortalToken(jti, { partnerId: params.consultationId, branchId: bId, code: partnerCode, exp });
    if (typeof consultDocRef?.set === "function") {
      await consultDocRef.set({ partnerPortalJti: jti, portalLinkSentAt: null }, { merge: true });
    }
    await createAuditLog({
      actorId: params.actorId ?? (params.mode === "auto" ? "system:auto-issue" : "firebase-admin"),
      actorEmail: params.actorEmail ?? null,
      action: "partner.approve",
      entityType: "consultation",
      entityId: params.consultationId,
      afterJson: {
        approved: true,
        referralCode: partnerCode,
        jti,
        ...(params.mode === "auto" ? { auto: true } : {}),
      },
    });
  } else if (!jti) {
    jti = crypto.randomUUID();
  }

  const portalToken = generatePartnerPortalToken({ partnerId: params.consultationId, branchId: bId, code: partnerCode, jti });
  const portalUrl = `/partner/p/${portalToken}`;
  const smsText = preparePartnerPortalSms(partnerName, portalUrl);

  return {
    ...result,
    success: (result as any).success ?? true,
    referralCode: partnerCode,
    code: partnerCode,
    branchId: bId,
    partnerName,
    newlyApproved: Boolean((result as any).newlyApproved),
    skippedReason: (result as any).skippedReason,
    portalToken,
    portalUrl,
    smsText,
  };
}
