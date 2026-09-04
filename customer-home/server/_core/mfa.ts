import { generateSecret, generateURI, verifySync } from "otplib";
import crypto from "crypto";
import { ENV, getProcessEnv } from "./env.js";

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

export function hashBackupCode(code: string): string {
  return crypto.createHash("sha256").update(code.trim().toUpperCase()).digest("hex");
}

export function generateBackupCodes(count = 8): {
  backupCodes: string[];
  hashedBackupCodes: string[];
} {
  const backupCodes: string[] = [];
  const hashedBackupCodes: string[] = [];

  for (let i = 0; i < count; i++) {
    // 8-character hex code, e.g. 4B2A-91C0
    const raw = crypto.randomBytes(4).toString("hex").toUpperCase();
    const formatted = `${raw.slice(0, 4)}-${raw.slice(4)}`;
    backupCodes.push(formatted);
    hashedBackupCodes.push(hashBackupCode(formatted));
  }

  return { backupCodes, hashedBackupCodes };
}

export function verifyTotpToken(token: string, secret: string): boolean {
  try {
    const res = verifySync({ token: token.trim(), secret: secret.trim() });
    return res && typeof res === "object" ? res.valid : Boolean(res);
  } catch {
    return false;
  }
}

export function verifyAndConsumeBackupCode(
  inputCode: string,
  hashedCodes: string[]
): { valid: boolean; remainingHashedCodes: string[] } {
  const inputHash = hashBackupCode(inputCode);
  const index = hashedCodes.indexOf(inputHash);

  if (index === -1) {
    return { valid: false, remainingHashedCodes: hashedCodes };
  }

  const remaining = [...hashedCodes];
  remaining.splice(index, 1);
  return { valid: true, remainingHashedCodes: remaining };
}

export function shouldEnforceMfa(): boolean {
  if (getProcessEnv().MFA_ENFORCE === "false" || ENV.mfaEnforce === "false") {
    return false;
  }
  return true;
}
