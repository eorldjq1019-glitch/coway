import { Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";

export interface PartnerDocRecord {
  id: string;
  partnerId: string;
  docType: "id_card" | "bank_book" | "tax_registration";
  fileName: string;
  fileUrl: string;
  fileKey?: string;
  uploadedAt: Date;
  retentionExpiresAt: Date; // 5년 법정 보관 만료 시점
  verified: boolean;
  status: "submitted" | "approved" | "rejected";
  rejectionReason?: string;
}

export function compute5YearRetentionExpiry(now = new Date()): Date {
  const expiry = new Date(now);
  expiry.setFullYear(expiry.getFullYear() + 5);
  return expiry;
}

export async function savePartnerDoc(params: {
  partnerId: string;
  docType: PartnerDocRecord["docType"];
  fileName: string;
  fileUrl: string;
  fileKey?: string;
}): Promise<string> {
  const now = new Date();
  const retentionExpiresAt = compute5YearRetentionExpiry(now);

  const docData: Record<string, any> = {
    partnerId: params.partnerId,
    docType: params.docType,
    fileName: params.fileName,
    fileUrl: params.fileUrl,
    uploadedAt: Timestamp.fromDate(now),
    retentionExpiresAt: Timestamp.fromDate(retentionExpiresAt),
    verified: false,
    status: "submitted",
  };
  if (params.fileKey) {
    docData.fileKey = params.fileKey;
  }

  const docRef = await firestore.collection("partner_documents").add(docData);
  return docRef.id;
}

export async function getPartnerDocs(partnerId: string): Promise<PartnerDocRecord[]> {
  try {
    const snap = await firestore
      .collection("partner_documents")
      .where("partnerId", "==", partnerId)
      .orderBy("uploadedAt", "desc")
      .get();

    return snap.docs.map((doc) => {
      const data = doc.data();
      return {
        id: doc.id,
        partnerId: data.partnerId,
        docType: data.docType || "id_card",
        fileName: data.fileName || "document.pdf",
        fileUrl: data.fileUrl || "",
        ...(data.fileKey ? { fileKey: data.fileKey } : {}),
        uploadedAt: data.uploadedAt?.toDate ? data.uploadedAt.toDate() : new Date(),
        retentionExpiresAt: data.retentionExpiresAt?.toDate
          ? data.retentionExpiresAt.toDate()
          : compute5YearRetentionExpiry(),
        verified: Boolean(data.verified),
        status: data.status || "submitted",
        rejectionReason: data.rejectionReason,
      };
    });
  } catch {
    return [];
  }
}

export async function updatePartnerDocStatus(
  docId: string,
  status: "approved" | "rejected",
  rejectionReason?: string
): Promise<void> {
  await firestore
    .collection("partner_documents")
    .doc(String(docId))
    .set(
      {
        status,
        verified: status === "approved",
        rejectionReason: status === "rejected" ? rejectionReason || "서류 식별 불가" : null,
        updatedAt: Timestamp.fromDate(new Date()),
      },
      { merge: true }
    );
}
