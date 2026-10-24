import { captureServerError } from "../_core/monitoring.js";
import { privateSignedUrl } from "../storagePrivate.js";
import type { PartnerDocRecord } from "./partnerDocs.js";

export type SignedPartnerDoc = Omit<PartnerDocRecord, "fileUrl"> & {
  viewUrl: string | null;
};

export async function signPartnerDocs(
  docs: PartnerDocRecord[],
  partnerId: string,
  signer: (key: string, expiresIn?: number) => Promise<string> = privateSignedUrl
): Promise<SignedPartnerDoc[]> {
  const prefix = `partner-docs/${partnerId}/`;
  const results: SignedPartnerDoc[] = [];

  for (const doc of docs) {
    const { fileUrl: _unused, ...rest } = doc;
    let viewUrl: string | null = null;

    const isOwner = doc.partnerId === partnerId;
    const hasValidKey = typeof doc.fileKey === "string" && doc.fileKey.startsWith(prefix);

    if (isOwner && hasValidKey && doc.fileKey) {
      try {
        const signed = await signer(doc.fileKey, 300);
        viewUrl = signed || null;
      } catch (err: any) {
        captureServerError(err, { stage: "partnerDocSign", docId: doc.id });
        viewUrl = null;
      }
    }

    results.push({
      ...rest,
      viewUrl,
    });
  }

  return results;
}
