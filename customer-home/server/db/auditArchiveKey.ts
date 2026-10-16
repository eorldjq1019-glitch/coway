import crypto from "crypto";

export function sha256HexBuf(buf: Buffer): string {
  return crypto.createHash("sha256").update(buf).digest("hex");
}

export function sha256Hex(content: string | Buffer): string {
  return typeof content === "string"
    ? crypto.createHash("sha256").update(content, "utf-8").digest("hex")
    : sha256HexBuf(content);
}

export function buildAuditArchiveRelKey(monthKey: string, firstId: string, lastId: string): string {
  return `auditLogs/${monthKey}/${firstId}-${lastId}.ndjson`;
}

export function auditArchiveRunDocId(relKey: string): string {
  return sha256Hex(relKey).slice(0, 16);
}
