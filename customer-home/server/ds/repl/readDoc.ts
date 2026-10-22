import { createHash } from "node:crypto";
import { encodeDoc, canonicalJson } from "../../_core/db/codec.js";

export interface FirestoreDocSnapshot {
  exists: boolean;
  data?: () => unknown;
  createTime?: { seconds: number; nanoseconds: number };
  updateTime?: { seconds: number; nanoseconds: number };
  readTime?: { seconds: number; nanoseconds: number };
}

export interface ReadDocResult {
  exists: boolean;
  data?: unknown;
  createUs?: number;
  updateUs?: number;
  readTimeUs: number;
  hash: string;
}

export function timestampToMicros(ts: { seconds: number; nanoseconds: number }): number {
  if (typeof ts.seconds !== "number" || typeof ts.nanoseconds !== "number") {
    throw new Error("Invalid timestamp object");
  }
  const s = BigInt(Math.floor(ts.seconds));
  const ns = BigInt(Math.floor(ts.nanoseconds));
  const us = s * BigInt(1000000) + ns / BigInt(1000);
  const num = Number(us);
  if (!Number.isSafeInteger(num) || num < 0) {
    throw new Error(`Timestamp microseconds out of safe range: ${num}`);
  }
  return num;
}

export function toReadResult(
  snap: FirestoreDocSnapshot,
  options?: { excludeFields?: string[] }
): ReadDocResult {
  if (!snap.exists) {
    if (!snap.readTime) {
      throw new Error("Missing readTime on non-existent document snapshot");
    }
    const readTimeUs = timestampToMicros(snap.readTime);
    return {
      exists: false,
      readTimeUs,
      hash: "",
    };
  }

  if (typeof snap.data !== "function") {
    throw new Error("Missing data() method on existing document snapshot");
  }
  const rawData = snap.data();
  if (!rawData || typeof rawData !== "object" || Array.isArray(rawData)) {
    throw new Error("Document data() must return a non-null object");
  }

  if (!snap.createTime) {
    throw new Error("Missing createTime on existing document snapshot");
  }
  if (!snap.updateTime) {
    throw new Error("Missing updateTime on existing document snapshot");
  }

  const createUs = timestampToMicros(snap.createTime);
  const updateUs = timestampToMicros(snap.updateTime);
  const readTimeUs = snap.readTime ? timestampToMicros(snap.readTime) : updateUs;

  const dataObj = { ...(rawData as Record<string, unknown>) };
  if (options?.excludeFields && Array.isArray(options.excludeFields)) {
    for (const field of options.excludeFields) {
      delete dataObj[field];
    }
  }

  const encodedData = encodeDoc(dataObj);
  const hash = createHash("sha256")
    .update(canonicalJson(encodedData))
    .digest("hex");

  return {
    exists: true,
    data: encodedData,
    createUs,
    updateUs,
    readTimeUs,
    hash,
  };
}
