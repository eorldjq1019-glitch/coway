import { encryptLeadField, decryptLeadField } from "./leadCrypto.js";
import { hashLeadToken } from "../../shared/tokenHash.js";

export const TOKEN_FIELDS = ["portalToken", "confirmationToken", "completionToken", "customerToken"] as const;

export function hashField(name: string): string {
  return `${name}Hash`;
}

export function sealLeadToken(raw: string | null | undefined): string | null | undefined {
  if (raw === null) return null;
  if (raw === undefined) return undefined;
  if (typeof raw !== "string" || !raw) return raw;
  return encryptLeadField(raw);
}

export function openLeadToken(stored: unknown): string {
  if (typeof stored !== "string") {
    return typeof stored === "string" ? stored : "";
  }
  if (!stored.startsWith("enc:v1:")) {
    return stored;
  }
  return decryptLeadField(stored, true);
}

export function sealTokenFields(rawRecord: Record<string, any>): Record<string, any> {
  const result: Record<string, any> = { ...rawRecord };
  for (const field of TOKEN_FIELDS) {
    const rawVal = rawRecord[field];
    if (typeof rawVal === "string" && rawVal) {
      result[field] = encryptLeadField(rawVal);
      result[hashField(field)] = hashLeadToken(rawVal);
    }
  }
  return result;
}
