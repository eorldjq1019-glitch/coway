import { listFeatureFlags } from "./featureFlags.js";
import { getPartnerContract } from "./partnerContract.js";
import { referralCodeOwner } from "./partnerPortal.js";
import { captureServerError } from "../_core/monitoring.js";

export async function isLinkLockFlagOn(): Promise<boolean> {
  try {
    const flags = await listFeatureFlags();
    return Boolean(flags.find((x) => x.key === "partner_link_requires_contract")?.isEnabled);
  } catch (e) {
    captureServerError(e, { stage: "partnerContractGate.featureFlag" });
    return false;
  }
}

export async function isReferralLockedByContract(codeDocData: any): Promise<boolean> {
  const flagOn = await isLinkLockFlagOn();
  if (!flagOn) return false;

  const ownerId = referralCodeOwner(codeDocData);
  if (!ownerId) return true;

  try {
    const contract = await getPartnerContract(ownerId);
    return contract?.status !== "signed";
  } catch (err) {
    captureServerError(err, { stage: "partnerContractGate.getPartnerContract" });
    return true;
  }
}

export async function isPartnerPortalLinkLocked(contractStatus?: string | null): Promise<boolean> {
  const flagOn = await isLinkLockFlagOn();
  if (!flagOn) return false;
  return contractStatus !== "signed";
}
