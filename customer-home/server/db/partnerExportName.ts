import { firestore } from "../_core/firestore.js";
import { CONSULTATIONS } from "./collections.js";
import { decryptLeadField } from "./leadCrypto.js";
import { escapeCsv } from "../../shared/csvEscape.js";

export function csvCell(v: unknown): string {
  if (v === null || v === undefined) return '""';
  const res = escapeCsv(v);
  return res === "" ? '""' : res;
}

export async function getPartnerLabel(code: string): Promise<string> {
  if (!code) return "파트너";
  try {
    const snap = await firestore.collection("referralCodes").doc(code).get();
    if (snap?.exists) {
      const d = snap.data();
      return d?.partnerName || d?.label || "파트너";
    }
  } catch {
    // fallback
  }
  return "파트너";
}

export async function getPartnerRealName(ownerConsultationId: string | null): Promise<string | null> {
  if (!ownerConsultationId) return null;
  try {
    const snap = await firestore.collection(CONSULTATIONS).doc(ownerConsultationId).get();
    if (snap?.exists) {
      const raw = snap.data()?.name;
      if (raw) {
        const decrypted = decryptLeadField(raw, false);
        return decrypted ? String(decrypted) : null;
      }
    }
  } catch {
    // fallback
  }
  return null;
}
