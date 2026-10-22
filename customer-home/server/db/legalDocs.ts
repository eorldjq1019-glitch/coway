import { firestore } from "../_core/firestore.js";
import { ymdKst } from "../../shared/kst.js";
import { TRPCError } from "@trpc/server";
import { txAuditLog } from "./txAudit.js";
import { hasLegalDocPlaceholders } from "../../shared/legalPlaceholders.js";
import { PRIVACY_POLICY_V2_MD } from "./legalDefaults.privacy.js";
import { TERMS_OF_SERVICE_V2_MD } from "./legalDefaults.terms.js";
export { hasLegalDocPlaceholders, PRIVACY_POLICY_V2_MD, TERMS_OF_SERVICE_V2_MD };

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

export interface LegalDocAuditMeta {
  actorId?: string;
  actorEmail?: string | null;
}

const DEFAULT_PRIVACY_POLICY: Omit<LegalDoc, "docId"> = {
  title: "개인정보처리방침",
  version: 1,
  effectiveDate: "2026-09-18",
  updatedAt: "2026-09-18T00:00:00+09:00",
  updatedBy: "system_init",
  contentMd: PRIVACY_POLICY_V2_MD,
};

const DEFAULT_TERMS_OF_SERVICE: Omit<LegalDoc, "docId"> = {
  title: "서비스 이용약관",
  version: 1,
  effectiveDate: "2026-09-18",
  updatedAt: "2026-09-18T00:00:00+09:00",
  updatedBy: "system_init",
  contentMd: TERMS_OF_SERVICE_V2_MD,
};

export async function getLegalDoc(docId: "privacy_policy" | "terms_of_service"): Promise<LegalDoc> {
  const docRef = firestore.collection("legal_docs").doc(docId);
  const snap = await docRef.get();
  const fallback = docId === "privacy_policy" ? DEFAULT_PRIVACY_POLICY : DEFAULT_TERMS_OF_SERVICE;

  if (snap.exists) {
    const data = (snap.data() || {}) as Partial<LegalDoc>;
    return {
      docId,
      title: data.title ?? fallback.title,
      contentMd: data.contentMd ?? fallback.contentMd,
      version: data.version ?? 1,
      effectiveDate: data.effectiveDate ?? fallback.effectiveDate,
      updatedAt: data.updatedAt ?? fallback.updatedAt,
      updatedBy: data.updatedBy ?? fallback.updatedBy,
    };
  }

  return { docId, ...fallback };
}

export async function updateLegalDoc(
  docId: "privacy_policy" | "terms_of_service",
  contentMd: string,
  effectiveDate: string,
  updatedBy: string,
  expectedVersion: number,
  auditMeta?: LegalDocAuditMeta
): Promise<LegalDoc> {
  const docRef = firestore.collection("legal_docs").doc(docId);
  const auditLogId = firestore.collection("auditLogs").doc().id;
  const fallback = docId === "privacy_policy" ? DEFAULT_PRIVACY_POLICY : DEFAULT_TERMS_OF_SERVICE;

  return await firestore.runTransaction(async (tx) => {
    const snap = await tx.get(docRef);
    const data = (snap.exists ? (snap.data() || {}) : {}) as Partial<LegalDoc>;

    const currentTitle = data.title ?? fallback.title;
    const currentVersion = data.version ?? (snap.exists ? 1 : fallback.version);
    const currentEffectiveDate = data.effectiveDate ?? fallback.effectiveDate;
    const currentContentMd = data.contentMd ?? fallback.contentMd;
    const currentUpdatedBy = data.updatedBy ?? (snap.exists ? "system_init" : fallback.updatedBy);

    const historyRef = docRef.collection("history").doc(String(currentVersion));
    const histSnap = await tx.get(historyRef);

    if (currentVersion !== expectedVersion) {
      throw new TRPCError({ code: "CONFLICT", message: "다른 사람이 먼저 개정했습니다. 새로고침 후 다시 저장하세요." });
    }
    if (effectiveDate < currentEffectiveDate) {
      throw new TRPCError({ code: "BAD_REQUEST", message: `시행일은 현재 시행일(${currentEffectiveDate})보다 빠를 수 없습니다.` });
    }

    let shouldCreateHistory = true;
    if (histSnap.exists) {
      const histData = (histSnap.data() || {}) as Partial<LegalDocHistoryItem>;
      if (histData.contentMd === currentContentMd && histData.effectiveDate === currentEffectiveDate) {
        shouldCreateHistory = false;
      } else {
        throw new TRPCError({ code: "CONFLICT", message: "개정 이력이 현재 문서와 맞지 않습니다. 관리자에게 문의하세요." });
      }
    }

    const now = new Date();
    const nowIso = now.toISOString();

    if (shouldCreateHistory) {
      tx.create(historyRef, {
        version: currentVersion,
        contentMd: currentContentMd,
        effectiveDate: currentEffectiveDate,
        archivedAt: nowIso,
        updatedBy: currentUpdatedBy,
      });
    }

    const nextVersion = currentVersion + 1;
    const updated: Omit<LegalDoc, "docId"> = {
      title: currentTitle,
      contentMd,
      version: nextVersion,
      effectiveDate,
      updatedAt: nowIso,
      updatedBy,
    };
    tx.set(docRef, updated);

    txAuditLog(tx, auditLogId, {
      action: "legal_doc.update",
      actorId: auditMeta?.actorId ?? updatedBy ?? "president",
      actorEmail: auditMeta?.actorEmail ?? null,
      entityType: "legal_doc",
      entityId: docId,
      afterJson: { effectiveDate, length: contentMd.length, version: nextVersion },
      createdAt: now,
    });

    return { docId, ...updated };
  });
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

export const legalDocs = { getLegalDoc, updateLegalDoc, listLegalDocHistory };
export default legalDocs;
