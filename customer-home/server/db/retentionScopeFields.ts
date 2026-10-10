import { FieldPath } from "firebase-admin/firestore";

export const LEAD_DOC_DELETE_FIELDS = [
  "customerName",
  "birthOrRegNo",
  "installationAddress",
  "installAddress",
  "address",
  "region",
  "phoneHash",
  "operatorNote",
  "callbackNote",
  "portalToken",
  "portalExpiresAt",
  "confirmationToken",
  "completionToken",
  "customerToken",
  "newPortalToken",
  "portalUrl",
  "portalTokenHash",
  "confirmationTokenHash",
  "completionTokenHash",
  "customerTokenHash",
  "newPortalTokenHash",
] as const;

export const LEAD_DOC_DELETE_NESTED = [
  new FieldPath("remoteRequest", "installAddress"),
  new FieldPath("contactPreference", "note"),
  new FieldPath("satisfaction", "comment"),
] as const;
