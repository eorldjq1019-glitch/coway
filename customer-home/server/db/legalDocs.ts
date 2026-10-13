import { firestore } from "../_core/firestore.js";
import { ymdKst } from "../../shared/kst.js";

export interface LegalDoc {
  docId: string;
  title: string;
  contentMd: string;
  version: number;
  effectiveDate: string; // YYYY-MM-DD
  updatedAt: string;
  updatedBy: string;
}

export interface LegalDocHistoryItem {
  version: number;
  contentMd: string;
  effectiveDate: string;
  archivedAt: string;
  updatedBy: string;
}

import { hasLegalDocPlaceholders } from "../../shared/legalPlaceholders.js";
import { PRIVACY_POLICY_V2_MD } from "./legalDefaults.privacy.js";
import { TERMS_OF_SERVICE_V2_MD } from "./legalDefaults.terms.js";
export { hasLegalDocPlaceholders, PRIVACY_POLICY_V2_MD, TERMS_OF_SERVICE_V2_MD };

const DEFAULT_PRIVACY_POLICY: Omit<LegalDoc, "docId"> = {
  title: "개인정보처리방침",
  version: 1,
  effectiveDate: "2026-09-18",
  updatedAt: new Date().toISOString(),
  updatedBy: "system_init",
  contentMd: PRIVACY_POLICY_V2_MD,
};

const DEFAULT_TERMS_OF_SERVICE: Omit<LegalDoc, "docId"> = {
  title: "서비스 이용약관",
  version: 1,
  effectiveDate: "2026-09-18",
  updatedAt: new Date().toISOString(),
  updatedBy: "system_init",
  contentMd: TERMS_OF_SERVICE_V2_MD,
};

export async function getLegalDoc(docId: "privacy_policy" | "terms_of_service"): Promise<LegalDoc> {
  const docRef = firestore.collection("legal_docs").doc(docId);
  const snap = await docRef.get();

  if (snap.exists) {
    const data = snap.data() as Omit<LegalDoc, "docId">;
    return { docId, ...data };
  }

  // 초기 시드 주입
  const initial = docId === "privacy_policy" ? DEFAULT_PRIVACY_POLICY : DEFAULT_TERMS_OF_SERVICE;
  await docRef.set(initial);
  return { docId, ...initial };
}

export async function updateLegalDoc(
  docId: "privacy_policy" | "terms_of_service",
  contentMd: string,
  effectiveDate: string,
  updatedBy: string
): Promise<LegalDoc> {
  const docRef = firestore.collection("legal_docs").doc(docId);
  const current = await getLegalDoc(docId);

  // 이전 버전 불변 백업 (history 서브컬렉션)
  const historyRef = docRef.collection("history").doc(String(current.version));
  await historyRef.set({
    version: current.version,
    contentMd: current.contentMd,
    effectiveDate: current.effectiveDate,
    archivedAt: new Date().toISOString(),
    updatedBy: current.updatedBy,
  });

  const nextVersion = current.version + 1;
  const updated: Omit<LegalDoc, "docId"> = {
    title: current.title,
    contentMd,
    version: nextVersion,
    effectiveDate,
    updatedAt: new Date().toISOString(),
    updatedBy,
  };

  await docRef.set(updated);
  return { docId, ...updated };
}

export async function listLegalDocHistory(
  docId: "privacy_policy" | "terms_of_service"
): Promise<LegalDocHistoryItem[]> {
  const docRef = firestore.collection("legal_docs").doc(docId);
  const snap = await docRef.collection("history").orderBy("version", "desc").limit(50).get();
  return snap.docs.map((d) => d.data() as LegalDocHistoryItem);
}

export async function getEffectiveLegalDoc(
  docId: "privacy_policy" | "terms_of_service",
  today: string = ymdKst()
): Promise<LegalDoc & { upcoming: { version: number; effectiveDate: string; contentMd: string } | null }> {
  const latest = await getLegalDoc(docId);
  if (latest.effectiveDate <= today) return { ...latest, upcoming: null };
  const history = await listLegalDocHistory(docId);
  const h = history.filter((x) => x.effectiveDate <= today).sort((a, b) => b.version - a.version)[0];
  if (!h) return { ...latest, upcoming: null };
  return {
    ...latest,
    version: h.version,
    contentMd: h.contentMd,
    effectiveDate: h.effectiveDate,
    upcoming: { version: latest.version, effectiveDate: latest.effectiveDate, contentMd: latest.contentMd },
  };
}

export const legalDocs = {
  getLegalDoc,
  updateLegalDoc,
  listLegalDocHistory,
};

export default legalDocs;
