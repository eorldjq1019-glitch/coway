import { createHash } from "node:crypto";
import { encodeDoc, canonicalJson } from "../../_core/db/codec.js";
import type { DsVersion } from "./version.js";

export interface SplitPathResult {
  collection: string;
  parent_path: string;
  id: string;
  policyKey: string;
  path: string;
}

export interface DocRow {
  collection: string;
  parent_path: string;
  id: string;
  path: string;
  data: unknown;
  doc_hash: string;
  create_us: number;
  update_us: number;
  ds_src_v: DsVersion;
}

export function splitPath(path: string): SplitPathResult | null {
  if (!path || typeof path !== "string") return null;
  if (path.startsWith("/") || path.endsWith("/") || path.includes("//")) {
    return null;
  }
  const segments = path.split("/");
  if (segments.length % 2 !== 0 || segments.length < 2) {
    return null;
  }
  for (const seg of segments) {
    if (seg.length === 0) return null;
  }

  const id = segments[segments.length - 1] ?? "";
  const collection = segments[segments.length - 2] ?? "";
  const parent_path = segments.slice(0, segments.length - 2).join("/");
  const policyKey = parent_path === "" ? collection : `${collection}(하위)`;

  return {
    collection,
    parent_path,
    id,
    policyKey,
    path,
  };
}

export function toDocRow(args: {
  path: string;
  data: unknown;
  version: DsVersion;
  createUs: number;
  updateUs: number;
}): DocRow {
  const split = splitPath(args.path);
  if (!split) {
    throw new Error(`Invalid path for doc row: ${args.path}`);
  }

  const encodedData = encodeDoc(args.data);
  const doc_hash = createHash("sha256")
    .update(canonicalJson(encodedData))
    .digest("hex");

  return {
    collection: split.collection,
    parent_path: split.parent_path,
    id: split.id,
    path: args.path,
    data: encodedData,
    doc_hash,
    create_us: args.createUs,
    update_us: args.updateUs,
    ds_src_v: args.version,
  };
}
