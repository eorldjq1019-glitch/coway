import { firestore } from "./_core/firestore.js";

const LEGAL_DOCS_COLLECTION = "legal_docs";

export type LegalDocId = "privacy_policy" | "terms_of_service";

export interface LegalDocPayload {
  title: string;
  contentMd: string;
  version: number | string;
  effectiveDate: string;
}

export async function readLegalDoc(
  docId: LegalDocId,
): Promise<LegalDocPayload | null> {
  try {
    const snap = await firestore.collection(LEGAL_DOCS_COLLECTION).doc(docId).get();
    if (!snap.exists) {
      return null;
    }
    const data = snap.data() || {};
    const title = typeof data.title === "string" ? data.title : "";
    const contentMd = typeof data.contentMd === "string" ? data.contentMd : "";
    const version = data.version ?? 1;
    const effectiveDate =
      typeof data.effectiveDate === "string" ? data.effectiveDate : "";

    return {
      title,
      contentMd,
      version,
      effectiveDate,
    };
  } catch {
    return null;
  }
}
