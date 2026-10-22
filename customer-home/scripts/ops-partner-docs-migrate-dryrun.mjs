import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

export function parsePartnerDocKey(rawUrl) {
  if (!rawUrl || typeof rawUrl !== "string") return null;
  const cleanUrl = rawUrl.split("?")[0].split("#")[0].trim();
  const mPub = cleanUrl.match(/^https?:\/\/[^\/]+\/(partner-docs\/.+)$/);
  if (mPub) return mPub[1];
  const mApi = cleanUrl.match(/^\/api\/storage\/(partner-docs\/.+)$/);
  if (mApi) return mApi[1];
  const mAsset = cleanUrl.match(/^\/assets\/(partner-docs\/.+)$/);
  if (mAsset) return mAsset[1];
  return null;
}

export function maskFileKey(key) {
  if (!key) return "";
  return key.slice(0, 12) + "…";
}

export function classifyDoc(doc) {
  const key = parsePartnerDocKey(doc?.fileUrl);
  if (!key) {
    return {
      id: doc?.id ?? "",
      status: "복원 불가",
      fileKey: "",
    };
  }

  const expectedPrefix = `partner-docs/${doc.partnerId}/`;
  if (!key.startsWith(expectedPrefix)) {
    return {
      id: doc.id,
      status: "소유 불일치",
      fileKey: maskFileKey(key),
    };
  }

  return {
    id: doc.id,
    status: "복원",
    fileKey: maskFileKey(key),
  };
}

export function dryRunMigratePartnerDocs(docs) {
  if (!Array.isArray(docs)) return [];
  return docs.map((doc) => classifyDoc(doc));
}

export function formatDryRunOutput(classifiedList) {
  const lines = classifiedList.map((item) => JSON.stringify(item));
  lines.push("R2 객체 존재는 미확인(10-11 partner-docs 삭제 도구가 있었음)");
  return lines.join("\n");
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const inputFilePath = process.argv[2];
  if (!inputFilePath) {
    console.error("Usage: node ops-partner-docs-migrate-dryrun.mjs <json-file-path>");
    process.exit(1);
  }
  const content = fs.readFileSync(inputFilePath, "utf8");
  const docs = JSON.parse(content);
  const result = dryRunMigratePartnerDocs(docs);
  console.log(formatDryRunOutput(result));
}
