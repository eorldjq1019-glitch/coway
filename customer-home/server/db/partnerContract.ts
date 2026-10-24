import { firestore } from "../_core/firestore.js";
import { Timestamp } from "firebase-admin/firestore";
import { TRPCError } from "@trpc/server";
import { consultationDoc } from "./collections.js";
import { createAuditLog } from "./auditLogs.js";
import {
  PartnerContractData,
  PartnerContractStatus,
  isHttpsUrl,
} from "../../shared/partnerContract.js";

export interface SetPartnerContractParams {
  id: string;
  status?: PartnerContractStatus;
  url?: string | null;
  externalId?: string | null;
  documentUrl?: string | null;
  version?: string | null;
}

export interface ActorContext {
  actorId?: string;
  actorEmail?: string | null;
  role?: string;
}

export async function getPartnerContract(
  id: string
): Promise<PartnerContractData | null> {
  const docRef = consultationDoc(id);
  const snap = await docRef.get();
  if (!snap.exists) return null;
  const data = snap.data() ?? {};
  const c = data.contract;
  if (!c || typeof c !== "object") {
    return {
      status: "none",
      url: null,
      sentAt: null,
      signedAt: null,
      externalId: null,
      version: null,
      documentUrl: null,
      eventIds: [],
      updatedAt: "",
      updatedBy: "",
    };
  }
  return {
    status: c.status || "none",
    url: c.url ?? null,
    sentAt: c.sentAt ?? null,
    signedAt: c.signedAt ?? null,
    externalId: c.externalId ?? null,
    version: c.version ?? null,
    documentUrl: c.documentUrl ?? null,
    eventIds: Array.isArray(c.eventIds) ? c.eventIds : [],
    updatedAt: c.updatedAt ?? "",
    updatedBy: c.updatedBy ?? "",
  };
}

export async function setPartnerContractByAdmin(
  params: SetPartnerContractParams,
  actor: ActorContext
): Promise<PartnerContractData> {
  if (params.url && !isHttpsUrl(params.url)) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "계약 주소는 https:// 로 시작해야 합니다.",
    });
  }
  if (params.documentUrl && !isHttpsUrl(params.documentUrl)) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "서명본 주소는 https:// 로 시작해야 합니다.",
    });
  }

  const docRef = consultationDoc(params.id);
  let resultContract: PartnerContractData | null = null;
  let beforeContractForAudit: Record<string, unknown> | null = null;

  await firestore.runTransaction(async (tx) => {
    const snap = await tx.get(docRef);
    if (!snap.exists) {
      throw new TRPCError({
        code: "NOT_FOUND",
        message: "존재하지 않는 회원입니다.",
      });
    }
    const data = snap.data() ?? {};
    if (data.partnerApprovalStatus !== "approved") {
      throw new TRPCError({
        code: "BAD_REQUEST",
        message: "승인된 회원만 계약을 등록할 수 있습니다.",
      });
    }

    const current: Partial<PartnerContractData> = (data.contract as Partial<PartnerContractData>) ?? {};
    const nowIso = new Date().toISOString();
    const nextStatus: PartnerContractStatus = params.status ?? current.status ?? "none";

    if (nextStatus === "sent") {
      const targetUrl = params.url !== undefined ? params.url : current.url;
      if (!targetUrl || !isHttpsUrl(targetUrl)) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "서명 대기로 바꾸려면 계약 주소가 필요합니다.",
        });
      }
    }

    let sentAt = current.sentAt ?? null;
    if (nextStatus === "sent" && !sentAt) {
      sentAt = nowIso;
    }

    let signedAt = current.signedAt ?? null;
    if (nextStatus === "signed" && !signedAt) {
      signedAt = nowIso;
    }

    const nextContract: PartnerContractData = {
      status: nextStatus,
      url: params.url !== undefined ? params.url : (current.url ?? null),
      sentAt,
      signedAt,
      externalId: params.externalId !== undefined ? params.externalId : (current.externalId ?? null),
      version: params.version !== undefined ? params.version : (current.version ?? null),
      documentUrl: params.documentUrl !== undefined ? params.documentUrl : (current.documentUrl ?? null),
      eventIds: Array.isArray(current.eventIds) ? current.eventIds : [],
      updatedAt: nowIso,
      updatedBy: actor.actorId || "admin",
    };

    beforeContractForAudit = current ? {
      status: current.status ?? "none",
      url: current.url ?? null,
      sentAt: current.sentAt ?? null,
      signedAt: current.signedAt ?? null,
      externalId: current.externalId ?? null,
      version: current.version ?? null,
    } : null;

    tx.update(docRef, {
      contract: nextContract,
      updatedAt: Timestamp.now(),
    });

    resultContract = nextContract;
  });

  const afterContractForAudit = resultContract ? {
    status: (resultContract as PartnerContractData).status,
    url: (resultContract as PartnerContractData).url,
    sentAt: (resultContract as PartnerContractData).sentAt,
    signedAt: (resultContract as PartnerContractData).signedAt,
    externalId: (resultContract as PartnerContractData).externalId,
    version: (resultContract as PartnerContractData).version,
  } : null;

  const actionName = "partner.contract_update";
  await createAuditLog({
    actorId: actor.actorId || "admin",
    actorEmail: actor.actorEmail || null,
    action: actionName,
    entityType: "consultation",
    entityId: params.id,
    beforeJson: beforeContractForAudit ? JSON.stringify(beforeContractForAudit) : null,
    afterJson: afterContractForAudit ? JSON.stringify(afterContractForAudit) : null,
  }).catch((err) => {
    console.warn("createAuditLog failed for partner.contract_update:", err);
  });

  return resultContract!;
}
