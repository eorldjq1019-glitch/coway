import { generateSecret, generateURI, verifySync } from "otplib";
import crypto from "crypto";
import { ENV, getProcessEnv, isTest } from "./env.js";

export interface MfaSetupData {
  secret: string;
  otpauthUrl: string;
  backupCodes: string[];
  hashedBackupCodes: string[];
}

export function generateTotpSecret(
  accountName: string,
  issuer = "Coway Platform"
): { secret: string; otpauthUrl: string } {
  const secret = generateSecret();
  const otpauthUrl = generateURI({ secret, label: accountName, issuer });
  return { secret, otpauthUrl };
}

const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

function getBackupHmacKey(): Buffer {
  const rawKey =
    (isTest() ? getProcessEnv().SENSITIVE_ENVELOPE_KEY : undefined) ??
    ENV.sensitiveEnvelopeKey;
  if (!rawKey) {
    throw new Error("[MFA] SENSITIVE_ENVELOPE_KEY is required for backup codes HMAC");
  }
  return crypto.createHmac("sha256", "mfa-backup-hmac-key").update(rawKey).digest();
}

export function hashBackupCode(code: string): string {
  const clean = code.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
  const key = getBackupHmacKey();
  return crypto.createHmac("sha256", key).update(clean).digest("hex");
}

export function generateBackupCodes(count = 8): {
  backupCodes: string[];
  hashedBackupCodes: string[];
} {
  const backupCodes: string[] = [];
  const hashedBackupCodes: string[] = [];

  for (let i = 0; i < count; i++) {
    // 10-character base32 code (50 bits), formatted as 5-5
    const bytes = crypto.randomBytes(10);
    const chars = Array.from(bytes).map((b) => BASE32_ALPHABET[b % 32]).join("");
    const formatted = `${chars.slice(0, 5)}-${chars.slice(5)}`;
    backupCodes.push(formatted);
    hashedBackupCodes.push(hashBackupCode(formatted));
  }

  return { backupCodes, hashedBackupCodes };
}

export function checkDelta(
  token: string,
  secret: string
): { valid: boolean; delta: number; counter: number } | null {
  try {
    const res = verifySync({ token: token.trim(), secret: secret.trim(), epochTolerance: 30 });
    if (res && typeof res === "object" && res.valid) {
      const delta = res.delta ?? 0;
      const counter = typeof (res as any).timeStep === "number" ? (res as any).timeStep : Math.floor(Date.now() / 30000);
      return { valid: true, delta, counter };
    }
    return null;
  } catch {
    return null;
  }
}

export function verifyTotpToken(token: string, secret: string): boolean {
  try {
    const res = checkDelta(token, secret);
    return Boolean(res?.valid);
  } catch {
    return false;
  }
}

export function verifyAndConsumeBackupCode(
  inputCode: string,
  hashedCodes: string[]
): { valid: boolean; remainingHashedCodes: string[] } {
  const inputHash = hashBackupCode(inputCode);
  const inputBuf = Buffer.from(inputHash, "hex");
  let foundIndex = -1;

  for (let i = 0; i < hashedCodes.length; i++) {
    const codeBuf = Buffer.from(hashedCodes[i]!, "hex");
    if (codeBuf.length === inputBuf.length && crypto.timingSafeEqual(codeBuf, inputBuf)) {
      foundIndex = i;
      break;
    }
  }

  if (foundIndex === -1) {
    return { valid: false, remainingHashedCodes: hashedCodes };
  }

  const remaining = [...hashedCodes];
  remaining.splice(foundIndex, 1);
  return { valid: true, remainingHashedCodes: remaining };
}

export function shouldEnforceMfa(): boolean {
  if (getProcessEnv().MFA_ENFORCE === "false" || ENV.mfaEnforce === "false") {
    return false;
  }
  return true;
}
