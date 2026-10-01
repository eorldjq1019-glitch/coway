import { encryptLeadField, decryptLeadField } from "./leadCrypto.js";

export type EmailBackfillSkipReason =
  | "no_email"
  | "already_encrypted"
  | "purged"
  | "masked_placeholder";

export type EmailBackfillAction =
  | { kind: "skip"; reason: EmailBackfillSkipReason }
  | { kind: "encrypt"; encrypted: string };

const MASKED = "***@***.***";
const PREFIX = "enc:v1:";

/**
 * 문서 하나의 이메일을 암호화해야 하는지 판정한다.
 * 암호화할 때는 복호화로 되돌려 원문과 같은지 확인하고, 다르면 예외를 던진다.
 */
export function planEmailBackfill(
  data: Record<string, unknown> | undefined,
  enc: (v: string) => string = encryptLeadField,
  dec: (v: string, throwOnFail?: boolean) => string = decryptLeadField,
): EmailBackfillAction {
  if (data?.isPurged === true) {
    return { kind: "skip", reason: "purged" };
  }

  const rawEmail = data?.email;
  if (typeof rawEmail !== "string") {
    return { kind: "skip", reason: "no_email" };
  }

  const trimmed = rawEmail.trim();
  if (trimmed === "") {
    return { kind: "skip", reason: "no_email" };
  }

  if (trimmed.startsWith(PREFIX) || rawEmail.startsWith(PREFIX)) {
    return { kind: "skip", reason: "already_encrypted" };
  }

  if (trimmed === MASKED) {
    return { kind: "skip", reason: "masked_placeholder" };
  }

  const normalized = trimmed.toLowerCase();
  const encrypted = enc(normalized);

  if (dec(encrypted, true) !== normalized) {
    throw new Error("email backfill verification failed");
  }

  return { kind: "encrypt", encrypted };
}
