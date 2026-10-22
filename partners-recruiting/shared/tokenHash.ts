import { createHash, createHmac } from "node:crypto";

export function hashLeadToken(raw: string): string {
  const secretKey = process.env.SENSITIVE_ENVELOPE_KEY;
  if (!secretKey) {
    throw new Error("SENSITIVE_ENVELOPE_KEY environment variable is missing");
  }
  const derivedKey = createHash("sha256").update(`${secretKey}:leadTokenHash`).digest();
  return createHmac("sha256", derivedKey).update(raw).digest("hex");
}
