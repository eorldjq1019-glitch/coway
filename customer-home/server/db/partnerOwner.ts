import { firestore } from "../_core/firestore.js";

export function partnerOwnerOf(cd: any): string | null {
  const owner = cd?.partnerId ?? cd?.ownerConsultationId ?? cd?.ownerId ?? null;
  if (typeof owner === "string") {
    const trimmed = owner.trim();
    return trimmed.length > 0 ? trimmed : null;
  }
  return null;
}

export async function resolvePartnerOwnerByCode(code: string): Promise<string | null> {
  if (!code || typeof code !== "string") return null;
  const trimmed = code.trim();
  if (!trimmed) return null;
  try {
    const snap = await firestore.collection("referralCodes").doc(trimmed).get();
    if (!snap?.exists) return null;
    return partnerOwnerOf(snap.data());
  } catch {
    return null;
  }
}
