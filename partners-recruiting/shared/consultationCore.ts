import { randomBytes } from "node:crypto";
import { CONSULTATIONS, CONSULTATION_ACTIVITIES } from "./collections.js";
import { stripUndefined } from "./stripUndefined.js";

export interface ContactPreference {
  mode: "call" | "no-call";
  channels: ("sms" | "kakao" | "email" | "portal" | "phone")[];
  window?: { days?: string[]; from?: string; to?: string };
  note?: string;
}

export interface CreateConsultationCoreInput {
  idempotencyKey: string; name: string; phone: string; email?: string | null; preferredAt?: Date | string | null;
  preferredTime?: string | null; preferredTimeSlot?: string | null; preferredContactMethod?: "전화" | "문자 메시지" | "카카오톡" | string;
  preferredChannel?: "phone" | "sms" | "kakao" | "email"; preferredDays?: string | null; contactPreference?: ContactPreference;
  confirmationToken?: string; source?: string | null; sourceToken?: string | null; referralCode?: string | null;
  utmSource?: string | null; utmMedium?: string | null; utmCampaign?: string | null; utmContent?: string | null; status?: string; leadStage?: string;
  partnerApprovalStatus?: "pending" | "approved" | "rejected"; priority?: "low" | "normal" | "high" | "urgent";
  planJson?: any; quoteSnapshot?: any; specialCode?: string; marketingConsent?: boolean; website?: string | null;
  agent?: any; origin?: string; assignedToUserId?: string | null; timezone?: string; branchId?: string | null;
  consentVersion?: string | null; consentTextHash?: string | null; referralCodeRaw?: string | null; referralCodeInvalid?: boolean; phoneHash?: string | null;
}

export function preparePartnerPortalSms(partnerName: string, portalUrl: string): string {
  return `[코웨이 파트너스] ${partnerName || "파트너"}님, 파트너 등록이 승인되었습니다. 전용 파트너 포털에 접속하여 추천인 코드 및 실적을 확인하세요: ${portalUrl}`;
}

export interface CreateConsultationCoreOptions {
  firestore?: any;
  createConsultationRequest?: (input: any) => Promise<string>;
  createConsultationActivity?: (input: any) => Promise<any>;
  sealToken?: (raw: string) => string;
  openToken?: (stored: unknown) => string;
}

export async function createConsultationCore(
  input: CreateConsultationCoreInput,
  options?: CreateConsultationCoreOptions
) {
  if (input.website && input.website.trim().length > 0) {
    return {
      id: input.idempotencyKey || "consultation-ok", portalToken: "ok", completionToken: "ok", customerToken: "ok",
      portalExpiresAt: new Date(Date.now() + 3600000), confirmationToken: "ok",
      slaDueAt: new Date(Date.now() + 4 * 3600000),
      contactPreference: { mode: "call", channels: ["phone"] } as ContactPreference,
      assignedToUserId: null, createdAt: new Date(), isExisting: false,
    };
  }

  const now = new Date();
  const id = input.idempotencyKey || randomBytes(16).toString("hex");

  const portalToken = randomBytes(24).toString("base64url");
  const portalExpiresAt = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
  const confirmationToken = input.confirmationToken || randomBytes(24).toString("base64url");
  const completionToken = randomBytes(24).toString("base64url");
  const customerToken = randomBytes(24).toString("base64url");
  const slaDueAt = new Date(now.getTime() + 4 * 60 * 60 * 1000);
  const preferredAt = input.preferredAt ? new Date(input.preferredAt) : new Date(now.getTime() + 24 * 3600000);

  let finalChannel = input.preferredChannel || "phone";
  if (input.preferredContactMethod === "카카오톡") finalChannel = "kakao";
  else if (input.preferredContactMethod === "문자 메시지") finalChannel = "sms";

  const contactPreference: ContactPreference = input.contactPreference || {
    mode: input.preferredContactMethod === "전화" || finalChannel === "phone" ? "call" : "no-call",
    channels: [finalChannel],
  };

  if (contactPreference.mode === "no-call") {
    const nonPhone = contactPreference.channels?.find((c: any) => c !== "phone") || "sms";
    finalChannel = nonPhone as any;
  }

  const initialStatus = input.status === "agent_pending_confirmation"
    ? "agent_pending_confirmation" : input.status === "remote-request" ? "remote-request" : "new";
  const leadStage = input.leadStage || initialStatus;

  const storedPortalToken = options?.sealToken ? options.sealToken(portalToken) : portalToken;
  const storedConfirmationToken = options?.sealToken ? options.sealToken(confirmationToken) : confirmationToken;
  const storedCompletionToken = options?.sealToken ? options.sealToken(completionToken) : completionToken;
  const storedCustomerToken = options?.sealToken ? options.sealToken(customerToken) : customerToken;

  const docData: Record<string, any> = {
    name: input.name, phone: input.phone, email: input.email ? input.email.trim().toLowerCase() : null,
    preferredAt, preferredTime: input.preferredTime ?? null, preferredTimeSlot: input.preferredTimeSlot ?? null,
    preferredContactMethod: input.preferredContactMethod ?? "전화", preferredDays: input.preferredDays ?? null,
    preferredChannel: finalChannel, contactPreference, portalToken: storedPortalToken, portalExpiresAt,
    confirmationToken: storedConfirmationToken, completionToken: storedCompletionToken, customerToken: storedCustomerToken, slaDueAt, status: initialStatus,
    leadStage, priority: input.priority ?? "normal",
    source: input.source || (input.sourceToken ? "partner_application" : "home_tour"),
    partnerApprovalStatus: input.partnerApprovalStatus ?? (input.source === "partner_application" ? "pending" : null),
    referralCode: input.referralCode ?? null, referralCodeRaw: input.referralCodeRaw ?? null, referralCodeInvalid: input.referralCodeInvalid ?? false, issuedReferralCode: null,
    utmSource: input.utmSource ?? null, utmMedium: input.utmMedium ?? null, utmCampaign: input.utmCampaign ?? null, utmContent: input.utmContent ?? null,
    assignedToUserId: input.assignedToUserId ?? null, resultType: null, lastContactedAt: null, nextFollowUpAt: null,
    noResponseCount: 0, consentAgreedAt: now, consentAt: now,
    consentVersion: input.consentVersion ?? null, consentTextHash: input.consentTextHash ?? null,
    marketingConsentAt: input.marketingConsent ? now : null, nightConsentAt: null,
    planJson: input.planJson || { productIds: [], monthlyTotal: 0 },
    quoteSnapshot: input.quoteSnapshot, specialCode: input.specialCode,
    sourceToken: input.sourceToken ?? null, agent: input.agent ?? null,
    origin: input.origin || (input.source === "agent" ? "agent" : "home_tour"),
    contractReadiness: "consultation", timezone: input.timezone || "Asia/Seoul",
    reapplyCount: 1, idempotencyKey: id, createdAt: now, updatedAt: now,
    branchId: input.branchId ?? null, ...(input.phoneHash ? { phoneHash: input.phoneHash } : {}),
  };

  if (options?.sealToken) {
    const { hashLeadToken } = await import("./tokenHash.js");
    Object.assign(docData, { portalTokenHash: hashLeadToken(portalToken), confirmationTokenHash: hashLeadToken(confirmationToken), completionTokenHash: hashLeadToken(completionToken), customerTokenHash: hashLeadToken(customerToken) });
  }

  if (options?.createConsultationRequest) {
    const resId = await options.createConsultationRequest(stripUndefined(docData));
    const effectiveId = resId || id;
    if (options.createConsultationActivity) {
      try {
        await options.createConsultationActivity({
          consultationId: effectiveId, type: "created", channel: "internal",
          body: input.source === "agent" ? "AI 에이전트에서 상담 신청이 접수되었습니다." : input.source === "partner_application" ? "파트너스 지원 상담 신청이 접수되었습니다." : "홈 투어에서 상담 신청이 접수되었습니다.",
          metadataJson: { preferredChannel: finalChannel, marketingConsent: Boolean(input.marketingConsent), source: input.source || "home_tour" },
        });
      } catch (e) {
        console.warn("[consultationCore.activity error]", e);
      }
    }
    return {
      id: effectiveId, portalToken, portalExpiresAt, confirmationToken, completionToken,
      customerToken, slaDueAt, contactPreference, assignedToUserId: input.assignedToUserId ?? null, createdAt: now,
      isExisting: false,
    };
  }

  let db = options?.firestore;
  if (!db) {
    const mod = await import("../server/_core/firestore.js");
    db = mod.firestore;
  }
  const docRef = db.collection(CONSULTATIONS).doc(id);
  const existingDoc = await docRef.get();
  const openDocTokens = (d: Record<string, any>, open: (v: unknown) => string, hashLeadToken: (v: string) => string) => {
    const check = (token: unknown, hashVal: unknown) => {
      if (!token) return token ?? null;
      if (!hashVal) return "";
      try {
        const raw = open(token);
        return (typeof hashVal === "string" && hashLeadToken(raw) === hashVal) ? raw : "";
      } catch { return ""; }
    };
    return {
      pToken: check(d.portalToken, d.portalTokenHash) ?? "",
      confToken: check(d.confirmationToken, d.confirmationTokenHash) ?? "",
      compToken: check(d.completionToken, d.completionTokenHash),
      custToken: check(d.customerToken, d.customerTokenHash),
    };
  };

  const existingResult = async (d: Record<string, any>) => {
    let pToken = d.portalToken ?? "", confToken = d.confirmationToken ?? "", compToken = d.completionToken ?? null, custToken = d.customerToken ?? null;
    if (options?.openToken) {
      const { hashLeadToken } = await import("./tokenHash.js");
      const res = openDocTokens(d, options.openToken, hashLeadToken);
      pToken = res.pToken; confToken = res.confToken; compToken = res.compToken; custToken = res.custToken;
    }
    return {
      id, portalToken: pToken, portalExpiresAt: d.portalExpiresAt ?? null, confirmationToken: confToken, slaDueAt: d.slaDueAt ?? null,
      contactPreference: d.contactPreference ?? null, completionToken: compToken, customerToken: custToken, assignedToUserId: d.assignedToUserId ?? null,
      createdAt: d.createdAt ?? now, isExisting: true,
    };
  };

  if (existingDoc.exists) {
    return await existingResult(existingDoc.data() ?? {});
  }

  try {
    await docRef.create(stripUndefined(docData));
  } catch (err: any) {
    const alreadyExists = err?.code === 6 || (typeof err?.message === "string" && /already exists|ALREADY_EXISTS/i.test(err.message));
    if (!alreadyExists) throw err;
    const raced = await docRef.get();
    if (!raced.exists) throw err;
    return await existingResult(raced.data() ?? {});
  }

  try {
    await db.collection(CONSULTATION_ACTIVITIES).add({ consultationId: id, type: "created", channel: "internal", body: input.source === "agent" ? "AI 에이전트에서 상담 신청이 접수되었습니다." : input.source === "partner_application" ? "파트너스 지원 상담 신청이 접수되었습니다." : "홈 투어에서 상담 신청이 접수되었습니다.", metadataJson: { preferredChannel: finalChannel, marketingConsent: Boolean(input.marketingConsent), source: input.source || "home_tour" }, createdAt: now });
  } catch (err) { console.warn("[consultationCore.createActivity error]", err); }

  return {
    id, portalToken, portalExpiresAt, confirmationToken, completionToken,
    customerToken, slaDueAt, contactPreference, assignedToUserId: input.assignedToUserId ?? null, createdAt: now,
    isExisting: false,
  };
}
