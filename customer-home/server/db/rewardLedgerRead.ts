import { firestore } from "../_core/firestore.js";
import { contractNoLast4 } from "../../shared/rewardContractNo.js";
import { decryptLeadContact, maskDisplayName } from "./leadCrypto.js";
import { deriveRewardTrack, REWARD_ELIGIBLE_STAGES } from "./rewardLedger.js";

export async function listPendingRewards(branchId?: string) {
  const snap = await firestore.collection("consultationRequests").where("rewardStatus", "==", "requested").limit(300).get();
  const items = snap.docs
    .map((doc) => ({ id: doc.id, data: doc.data() || {} }))
    .filter(({ data }) => (branchId ? data.branchId === branchId : true))
    .map(({ id, data }) => {
      const contact = decryptLeadContact(data, false);
      const reqAt = data.rewardRequestedAt;
      const requestedAt = typeof reqAt === "string" ? reqAt : reqAt?.toDate?.()?.toISOString() ?? (reqAt ? new Date(reqAt).toISOString() : "");
      return {
        consultationId: id,
        customerName: maskDisplayName(contact.name || ""),
        referralCode: data.referralCode ?? null,
        rewardTrack: data.rewardTrack,
        rewardTrackRequested: data.rewardTrackRequested ?? null,
        rewardTrackReason: data.rewardTrackReason ?? null,
        intakeIntent: data.intakeIntent ?? null,
        contractNoLast4: data.rewardContractNo ? contractNoLast4(data.rewardContractNo) : "",
        rewardContractDate: data.rewardContractDate ?? null,
        rewardRequestedBy: data.rewardRequestedBy ?? null,
        rewardRequestedAt: requestedAt,
        leadStage: data.leadStage ?? null,
        branchId: data.branchId ?? null,
      };
    });

  items.sort((a, b) => (a.rewardRequestedAt || "").localeCompare(b.rewardRequestedAt || ""));
  return items;
}

export function getRewardForLead(lead: any) {
  const stage = lead?.leadStage;
  const storedTrack = lead?.rewardTrack;
  const track = (storedTrack === "contract" || storedTrack === "referral")
    ? storedTrack
    : deriveRewardTrack(lead);

  return {
    track,
    eligibleStage: Boolean(stage && (REWARD_ELIGIBLE_STAGES as readonly string[]).includes(stage)),
    rewardStatus: lead?.rewardStatus ?? null,
    contractNoLast4: lead?.rewardContractNo ? contractNoLast4(lead.rewardContractNo) : null,
    rewardContractDate: lead?.rewardContractDate ?? null,
    rewardContractMonth: lead?.rewardContractMonth ?? null,
    rewardPayableMonth: lead?.rewardPayableMonth ?? null,
    rewardRequestedBy: lead?.rewardRequestedBy ?? null,
    rewardApprovedBy: lead?.rewardApprovedBy ?? null,
    rewardVoidReason: lead?.rewardVoidReason ?? null,
    rewardTrackRequested: lead?.rewardTrackRequested ?? null,
    rewardTrackReason: lead?.rewardTrackReason ?? null,
    intakeIntent: lead?.intakeIntent ?? null,
  };
}
