import { captureServerError } from "../_core/monitoring.js";
import { maskPhoneNumber } from "../../shared/pii.js";
import { checkReferralAbuseByHash } from "./partnerCompliance.js";
import { getConsultationRequestById } from "./crm.js";
import { decryptLeadField } from "./leadCrypto.js";
import { recordAttributionDispute } from "./partnerReferrals.js";

/** 추천 코드 접수 시 이상 징후 판정. 접수를 막지 않고 표시만 한다. */
export async function onReferralConsultation(p: { code: string; ipHash: string | null }): Promise<void> {
  if (!p.ipHash) return;
  try {
    await checkReferralAbuseByHash(p.code, p.ipHash);
  } catch (e) {
    captureServerError(e, { stage: "referralGuards.abuse" });
  }
}

/** 같은 번호가 다른 추천 코드로 다시 접수되면 귀속 분쟁 기록(번호는 가린 값). */
export async function onDuplicateConsultation(p: { existingId: string; newCode: string | null }): Promise<void> {
  if (!p.newCode) return;
  try {
    const existing: any = await getConsultationRequestById(p.existingId);
    const firstCode = existing?.referralCode;
    if (!firstCode || firstCode === p.newCode) return;
    await recordAttributionDispute({
      existingId: p.existingId, phoneHash: existing?.phoneHash ?? null,
      phone: maskPhoneNumber(decryptLeadField(existing.phone, false)),
      firstCode,
      lastCode: p.newCode,
      rule: "first",
    });
  } catch (e) {
    captureServerError(e, { stage: "referralGuards.dispute" });
  }
}
