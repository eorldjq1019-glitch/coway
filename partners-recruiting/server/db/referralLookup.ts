import { firestore } from "../_core/firestore.js";
import { REFERRAL_CODES } from "../../shared/collections.js";

export type ResolvedReferral = {
  code: string | null;
  branchId: string | null;
  raw: string | null;
  invalid: boolean;
};

export async function resolveReferralCode(
  raw: string | null | undefined
): Promise<ResolvedReferral> {
  const trimmed = (raw ?? "").trim();
  const normalized = trimmed.toUpperCase();

  if (!normalized) {
    return { code: null, branchId: null, raw: null, invalid: false };
  }

  if (!/^[A-Z0-9_-]{1,32}$/.test(normalized) || /^__.*__$/.test(normalized)) {
    return { code: null, branchId: null, raw: trimmed, invalid: true };
  }

  try {
    // 1차: 필드 조회 (where("code", "==", normalized).where("enabled", "==", true))
    const fieldSnap = await firestore
      .collection(REFERRAL_CODES)
      .where("code", "==", normalized)
      .where("enabled", "==", true)
      .limit(1)
      .get();

    if (!fieldSnap.empty && fieldSnap.docs[0]) {
      const doc = fieldSnap.docs[0];
      const data = doc.data() as Record<string, unknown>;
      const branchId =
        typeof data["branchId"] === "string" && data["branchId"].length > 0
          ? data["branchId"]
          : null;
      return { code: normalized, branchId, raw: trimmed, invalid: false };
    }

    // 2차: 문서 id 조회 폴백
    const idDoc = await firestore.collection(REFERRAL_CODES).doc(normalized).get();
    if (idDoc.exists) {
      const data = (idDoc.data() ?? {}) as Record<string, unknown>;
      if (data["enabled"] === true) {
        const branchId =
          typeof data["branchId"] === "string" && data["branchId"].length > 0
            ? data["branchId"]
            : null;
        return { code: normalized, branchId, raw: trimmed, invalid: false };
      }
    }

    // 없거나 비활성
    return { code: null, branchId: null, raw: trimmed, invalid: true };
  } catch (err) {
    console.warn("[resolveReferralCode] Firestore error — fail open:", err);
    return { code: null, branchId: null, raw: trimmed, invalid: false };
  }
}
