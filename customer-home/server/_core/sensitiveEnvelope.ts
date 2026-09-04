import crypto from "crypto";
import { ENV, isTest, getProcessEnv } from "./env.js";

const ALGORITHM = "aes-256-gcm";

function getKey(keyOverride?: string): Buffer | null {
  const rawKey = keyOverride ?? (isTest() ? getProcessEnv().SENSITIVE_ENVELOPE_KEY : undefined) ?? ENV.sensitiveEnvelopeKey;
  if (!rawKey) return null;
  if (Buffer.isBuffer(rawKey)) return rawKey;
  if (rawKey.length === 64 && /^[0-9a-fA-F]+$/.test(rawKey)) {
    return Buffer.from(rawKey, "hex");
  }
  return crypto.createHash("sha256").update(rawKey).digest();
}

export function isSensitiveEnvelopeEnabled(keyOverride?: string): boolean {
  return getKey(keyOverride) !== null;
}

export function validateSensitiveFieldType(fieldType: string, labelOrKey: string): void {
  const lower = `${fieldType} ${labelOrKey}`.toLowerCase();
  if (lower.includes("card") || lower.includes("카드")) {
    throw new Error(
      "카드정보 보관 규제에 따라 카드번호는 sensitive 타입으로 저장할 수 없습니다. (계좌번호만 허용)"
    );
  }
}

export function encryptSensitiveData(
  plainText: string,
  keyOverride?: string
): { cipherText: string; iv: string; authTag: string; last4: string } {
  const key = getKey(keyOverride);
  if (!key) {
    throw new Error(
      "SENSITIVE_ENVELOPE_KEY 환경변수가 설정되지 않아 민감정보 봉투 기능을 사용할 수 없습니다."
    );
  }

  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);

  let encrypted = cipher.update(plainText, "utf8", "hex");
  encrypted += cipher.final("hex");
  const authTag = cipher.getAuthTag().toString("hex");

  const digits = plainText.replace(/[^0-9]/g, "");
  const last4 = digits.length >= 4 ? digits.slice(-4) : plainText.slice(-4);

  return {
    cipherText: encrypted,
    iv: iv.toString("hex"),
    authTag,
    last4,
  };
}

export function decryptSensitiveData(
  payload: { cipherText: string; iv: string; authTag: string },
  keyOverride?: string
): string {
  const key = getKey(keyOverride);
  if (!key) {
    throw new Error(
      "SENSITIVE_ENVELOPE_KEY 환경변수가 설정되지 않아 민감정보를 복호화할 수 없습니다."
    );
  }

  const decipher = crypto.createDecipheriv(
    ALGORITHM,
    key,
    Buffer.from(payload.iv, "hex")
  );
  decipher.setAuthTag(Buffer.from(payload.authTag, "hex"));

  let decrypted = decipher.update(payload.cipherText, "hex", "utf8");
  decrypted += decipher.final("utf8");
  return decrypted;
}
