import { firestore } from "../_core/firestore.js";
import { contractNoLast4 } from "../../shared/rewardContractNo.js";
import { decryptLeadContact, maskDisplayName } from "./leadCrypto.js";
import { deriveRewardTrack, REWARD_ELIGIBLE_STAGES } from "./rewardLedger.js";

export interface ReadQuoteItem {
  productId: string;
  name: string;
  qty: number;
}

export function extractQuoteItems(lead: any): ReadQuoteItem[] {
  if (!lead) return [];

  if (Array.isArray(lead.rewardContractItems) && lead.rewardContractItems.length > 0) {
    return lead.rewardContractItems
      .filter((it: any) => Boolean(it?.productId))
      .map((it: any) => ({
        productId: String(it.productId),
        name: String(it.name || it.productName || it.productId),
        qty: Math.max(1, Math.floor(Number(it.qty)) || 1),
      }));
  }

  const rawList = lead.quoteSnapshot?.items ?? lead.planJson?.items;
  if (Array.isArray(rawList) && rawList.length > 0) {
    return rawList
      .filter((it: any) => Boolean(it?.productId || it?.id))
      .map((it: any) => ({
        productId: String(it.productId || it.id),
        name: String(it.name || it.productName || it.productId || it.id),
        qty: Math.max(1, Math.floor(Number(it.qty ?? it.quantity ?? 1)) || 1),
      }));
  }

  const singlePid = lead.quoteSnapshot?.productId || lead.productId;
  if (singlePid) {
    return [
      {
        productId: String(singlePid),
        name: String(lead.quoteSnapshot?.productName || lead.productName || singlePid),
        qty: 1,
      },
    ];
  }

  return [];
}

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
        quoteRevision: typeof data.quoteRevision === "number" ? data.quoteRevision : 0,
        quoteItems: extractQuoteItems(data),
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
    quoteRevision: typeof lead?.quoteRevision === "number" ? lead.quoteRevision : 0,
    quoteItems: extractQuoteItems(lead),
  };
}
