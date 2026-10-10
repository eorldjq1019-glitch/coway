import { encryptLeadField, decryptLeadField } from "./leadCrypto.js";

export const APPOINTMENT_PII_FIELDS = ["customerName", "phone", "address", "notes"] as const;

export type AppointmentPiiField = (typeof APPOINTMENT_PII_FIELDS)[number];

export function encryptAppointmentPii<T extends Record<string, any>>(payload: T): T {
  const out = { ...payload } as any;
  for (const f of APPOINTMENT_PII_FIELDS) {
    const v = payload[f];
    if (typeof v === "string" && v.length > 0) {
      out[f] = encryptLeadField(v);
    }
  }
  return out;
}

export function decryptAppointmentPii<T extends Record<string, any>>(doc: T): T {
  const out = { ...doc } as any;
  for (const f of APPOINTMENT_PII_FIELDS) {
    const v = doc[f];
    if (typeof v === "string") {
      out[f] = decryptLeadField(v, false);
    }
  }
  return out;
}
