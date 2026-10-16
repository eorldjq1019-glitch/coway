import crypto from "crypto";
import { firestore } from "../_core/firestore.js";
import { toFirestoreDoc } from "./admin.shared.js";

export function computeTranslateHash(name: string, spec1?: string, spec2?: string, targetLangs: string[] = []): string {
  const sorted = [...targetLangs].sort();
  const raw = `${name}::${spec1 ?? ""}::${spec2 ?? ""}::${sorted.join(",")}`;
  return crypto.createHash("sha256").update(raw).digest("hex");
}

export type CachedTranslation = {
  results: Record<string, { name?: string; spec1?: string; spec2?: string }>;
  failedLangs: string[];
  createdAt: Date;
};

export async function getTranslateCache(hash: string): Promise<CachedTranslation | null> {
  const docRef = firestore.collection("llmCache").doc(`translate_${hash}`);
  const snap = await docRef.get();
  if (!snap.exists) return null;
  const data = snap.data() ?? {};
  const createdAt = data.createdAt?.toDate ? data.createdAt.toDate() : (data.createdAt instanceof Date ? data.createdAt : new Date(data.createdAt || Date.now()));
  const ageMs = Date.now() - createdAt.getTime();
  if (ageMs > 24 * 60 * 60 * 1000) return null;
  if (!data.results) return null;
  return {
    results: data.results,
    failedLangs: data.failedLangs ?? [],
    createdAt,
  };
}

export async function saveTranslateCache(
  hash: string,
  data: { results: Record<string, { name?: string; spec1?: string; spec2?: string }>; failedLangs: string[] }
): Promise<void> {
  const docRef = firestore.collection("llmCache").doc(`translate_${hash}`);
  await docRef.set(toFirestoreDoc({
    results: data.results,
    failedLangs: data.failedLangs,
    status: "success",
    createdAt: new Date(),
  }));
}
