import { createHash, createHmac } from "node:crypto";
import { normalizePhoneKr } from "./phoneNormalize.js";

export function computePhoneHashWithKey(normalizedPhone: string, baseKey: string): string {
  const derivedKey = createHash("sha256").update(`${baseKey}:phoneHash`).digest();
  return createHmac("sha256", derivedKey).update(normalizedPhone).digest("hex");
}

export function tryComputePhoneHash(rawPhone: string): string | null {
  const key = process.env.SENSITIVE_ENVELOPE_KEY;
  if (!key) return null;
  const normalized = normalizePhoneKr(rawPhone);
  if (!normalized) return null;
  try {
    return computePhoneHashWithKey(normalized, key);
  } catch {
    return null;
  }
}
