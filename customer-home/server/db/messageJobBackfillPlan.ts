import { encryptLeadField, decryptLeadField } from "./leadCrypto.js";

export type MessageJobSkipReason = "purged" | "nothing_to_encrypt" | "already_encrypted";
export type MessageJobBackfillAction =
  | { kind: "skip"; reason: MessageJobSkipReason }
  | { kind: "encrypt"; update: { recipient?: string; body?: string } };

const PREFIX = "enc:v1:";
const MASKED_RECIPIENT = "010-****-****";
const MASKED_BODY = "***";

export function planMessageJobBackfill(
  data: Record<string, unknown> | undefined,
  enc: (v: string) => string = encryptLeadField,
  dec: (v: string, throwOnFail?: boolean) => string = decryptLeadField,
): MessageJobBackfillAction {
  if (data?.isPurged === true) {
    return { kind: "skip", reason: "purged" };
  }

  const rawRecipient = data?.recipient;
  let recipientAlreadyEncrypted = false;
  let recipientToEncrypt: string | null = null;

  if (typeof rawRecipient === "string") {
    const trimmedRecipient = rawRecipient.trim();
    if (rawRecipient.startsWith(PREFIX) || trimmedRecipient.startsWith(PREFIX)) {
      recipientAlreadyEncrypted = true;
    } else if (
      trimmedRecipient !== "" &&
      trimmedRecipient !== MASKED_RECIPIENT &&
      rawRecipient !== MASKED_RECIPIENT
    ) {
      recipientToEncrypt = rawRecipient;
    }
  }

  const rawBody = data?.body;
  let bodyAlreadyEncrypted = false;
  let bodyToEncrypt: string | null = null;

  if (typeof rawBody === "string") {
    const trimmedBody = rawBody.trim();
    if (rawBody.startsWith(PREFIX) || trimmedBody.startsWith(PREFIX)) {
      bodyAlreadyEncrypted = true;
    } else if (
      trimmedBody !== "" &&
      trimmedBody !== MASKED_BODY &&
      rawBody !== MASKED_BODY
    ) {
      bodyToEncrypt = rawBody;
    }
  }

  if (recipientToEncrypt === null && bodyToEncrypt === null) {
    if (recipientAlreadyEncrypted || bodyAlreadyEncrypted) {
      return { kind: "skip", reason: "already_encrypted" };
    }
    return { kind: "skip", reason: "nothing_to_encrypt" };
  }

  const update: { recipient?: string; body?: string } = {};

  if (recipientToEncrypt !== null) {
    const encrypted = enc(recipientToEncrypt);
    if (dec(encrypted, true) !== recipientToEncrypt) {
      throw new Error("messageJob backfill verification failed");
    }
    update.recipient = encrypted;
  }

  if (bodyToEncrypt !== null) {
    const encrypted = enc(bodyToEncrypt);
    if (dec(encrypted, true) !== bodyToEncrypt) {
      throw new Error("messageJob backfill verification failed");
    }
    update.body = encrypted;
  }

  return { kind: "encrypt", update };
}
