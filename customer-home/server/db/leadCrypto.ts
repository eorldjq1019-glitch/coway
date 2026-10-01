import crypto from "node:crypto";
import { encryptSensitiveData, decryptSensitiveData } from "../_core/sensitiveEnvelope.js";
import { ENV, isTest, getProcessEnv } from "../_core/env.js";

const PREFIX = "enc:v1:";

export function encryptLeadField(plainText: string): string {
  if (!plainText) return plainText;
  if (plainText.startsWith(PREFIX)) return plainText;
  const { cipherText, iv, authTag } = encryptSensitiveData(plainText);
  return `${PREFIX}${iv}:${authTag}:${cipherText}`;
}

/**
 * throwOnFail=true(기본): SMS/PDF/클릭투콜/HQ제출 등 실기능 경로에서 쓴다. 복호화 실패 시 예외 발생.
 * throwOnFail=false: 관리자 목록 표시 등 화면에 오류 메시지만 띄우면 되는 곳에서 사용.
 */
export function decryptLeadField(value: unknown, throwOnFail = true): string {
  if (typeof value !== "string" || !value.startsWith(PREFIX)) {
    return typeof value === "string" ? value : "";
  }
  const parts = value.slice(PREFIX.length).split(":");
  if (parts.length < 3) {
    if (throwOnFail) throw new Error("[leadCrypto] 복호화 실패: 잘못된 암호문 형식");
    return "[복호화 오류]";
  }
  const iv = parts[0];
  const authTag = parts[1];
  const cipherText = parts.slice(2).join(":");

  try {
    return decryptSensitiveData({ cipherText, iv, authTag });
  } catch (e) {
    if (throwOnFail) throw new Error(`[leadCrypto] 복호화 실패: ${(e as Error).message}`);
    return "[복호화 오류]";
  }
}

function getHashKey(): Buffer {
  const base =
    (isTest() ? getProcessEnv().SENSITIVE_ENVELOPE_KEY : undefined) ||
    ENV.sensitiveEnvelopeKey;
  if (!base) throw new Error("SENSITIVE_ENVELOPE_KEY 미설정 — phoneHash 계산 불가");
  return crypto.createHash("sha256").update(`${base}:phoneHash`).digest();
}

export function computePhoneHash(normalizedPhone: string): string {
  return crypto.createHmac("sha256", getHashKey()).update(normalizedPhone).digest("hex");
}

export function decryptLeadContact<T extends { [key: string]: any; name?: unknown; phone?: unknown; email?: unknown }>(
  doc: T,
  throwOnFail = true
): T {
  const result: any = {
    ...doc,
    name: decryptLeadField(doc.name, throwOnFail),
    phone: decryptLeadField(doc.phone, throwOnFail),
  };
  if (typeof doc.email === "string") {
    result.email = decryptLeadField(doc.email, throwOnFail);
  }
  return result;
}

export function maskDisplayName(name: string): string {
  if (!name) return name;
  return name.length <= 1 ? name : `${name[0]}${"*".repeat(name.length - 1)}`;
}
