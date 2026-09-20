import crypto from "node:crypto";
import { ENV } from "../_core/env.js";

const ALGORITHM = "aes-256-gcm";
const PREFIX = "enc:v1:";

function getKey(): Buffer {
  const rawKey = ((ENV as Record<string, unknown>).sensitiveEnvelopeKey as string | undefined) ?? process.env.SENSITIVE_ENVELOPE_KEY;
  if (!rawKey) throw new Error("SENSITIVE_ENVELOPE_KEY 환경변수가 설정되지 않았습니다.");
  if (rawKey.length === 64 && /^[0-9a-fA-F]+$/.test(rawKey)) return Buffer.from(rawKey, "hex");
  return crypto.createHash("sha256").update(rawKey).digest();
}

export function encryptLeadField(plainText: string): string {
  if (!plainText) return plainText;
  const key = getKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  let encrypted = cipher.update(plainText, "utf8", "hex");
  encrypted += cipher.final("hex");
  const authTag = cipher.getAuthTag().toString("hex");
  return `${PREFIX}${iv.toString("hex")}:${authTag}:${encrypted}`;
}

export function decryptLeadField(value: unknown): string {
  if (typeof value !== "string" || !value.startsWith(PREFIX)) return typeof value === "string" ? value : "";
  const parts = value.slice(PREFIX.length).split(":");
  if (parts.length < 3) return value;
  const ivHex = parts[0];
  const authTagHex = parts[1];
  const cipherText = parts.slice(2).join(":");
  const key = getKey();
  const decipher = crypto.createDecipheriv(ALGORITHM, key, Buffer.from(ivHex, "hex"));
  decipher.setAuthTag(Buffer.from(authTagHex, "hex"));
  let decrypted = decipher.update(cipherText, "hex", "utf8");
  decrypted += decipher.final("utf8");
  return decrypted;
}
