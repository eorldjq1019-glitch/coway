import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import { storageDelete } from "../storage.js";

export async function purgePartnerData(cId: string, counts: {
  errors: string[];
  partnerBankAccounts: number;
  partnerDocuments: number;
  referralCodes: number;
  partnerPortalTokens: number;
}): Promise<void> {
  // 1. Check partnerSettlements count for legalHold
  let hasSettlements = false;
  try {
    const sSnap = await firestore.collection("partnerSettlements").where("partnerId", "==", cId).limit(1).get();
    hasSettlements = !sSnap.empty && sSnap.docs.length > 0;
  } catch {
    counts.errors.push("partnerSettlements");
  }

  // 2. partnerBankAccounts/{cId}
  try {
    const bRef = firestore.collection("partnerBankAccounts").doc(cId);
    const bSnap = await bRef.get();
    if (bSnap.exists) {
      if (hasSettlements) {
        await bRef.set({ retentionLegalHold: true }, { merge: true });
      } else {
        await bRef.delete();
        counts.partnerBankAccounts++;
      }
    }
  } catch {
    counts.errors.push("partnerBankAccounts");
  }

  // 3. partner_documents(partnerId == cId)
  try {
    const dSnap = await firestore.collection("partner_documents").where("partnerId", "==", cId).get();
    for (const doc of dSnap.docs) {
      const data = doc.data();
      let deleteOk = true;
      if (data?.fileKey) {
        try {
          const res = await storageDelete(data.fileKey);
          if (res === false) deleteOk = false;
        } catch {
          deleteOk = false;
        }
      }
      if (deleteOk) {
        await doc.ref.delete();
        counts.partnerDocuments++;
      } else {
        counts.errors.push("partnerDocsStorage");
      }
    }
  } catch {
    counts.errors.push("partnerDocuments");
  }

  // 4. referralCodes (partnerId == cId OR ownerConsultationId == cId)
  try {
    const matchedDocs = new Map<string, any>();
    const [pSnap, oSnap] = await Promise.all([
      firestore.collection("referralCodes").where("partnerId", "==", cId).get(),
      firestore.collection("referralCodes").where("ownerConsultationId", "==", cId).get(),
    ]);
    for (const d of pSnap.docs) matchedDocs.set(d.id, d);
    for (const d of oSnap.docs) matchedDocs.set(d.id, d);

    for (const doc of Array.from(matchedDocs.values())) {
      await doc.ref.update({
        ownerName: FieldValue.delete(),
        partnerName: FieldValue.delete(),
        label: "삭제된 회원",
        enabled: false,
      });
      counts.referralCodes++;
    }
  } catch {
    counts.errors.push("referralCodes");
  }

  // 5. partnerPortalTokens (partnerId == cId)
  try {
    const tSnap = await firestore.collection("partnerPortalTokens").where("partnerId", "==", cId).get();
    for (const doc of tSnap.docs) {
      await doc.ref.update({
        revokedAt: Timestamp.now(),
        revocationReason: "purged",
      });
      counts.partnerPortalTokens++;
    }
  } catch {
    counts.errors.push("partnerPortalTokens");
  }
}
