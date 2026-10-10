import { assertLeadAccessById } from "../leadAccessHelpers.js";
import { decryptLeadContact } from "./leadCrypto.js";

export interface AppointmentInput {
  consultationId?: string;
  customerName?: string;
  phone?: string;
  [key: string]: any;
}

export async function resolveAppointmentContact<T extends AppointmentInput>(
  input: T,
  actor: any
): Promise<T> {
  if (!input.consultationId) {
    return input;
  }

  const needsPhone = !input.phone || input.phone.includes("*");
  const needsName = !input.customerName || input.customerName.includes("*");

  if (!needsPhone && !needsName) {
    return input;
  }

  const leadDoc = await assertLeadAccessById(input.consultationId, actor);
  const decrypted = decryptLeadContact(leadDoc, false);

  const updated = { ...input };
  if (needsPhone && decrypted.phone) {
    updated.phone = decrypted.phone;
  }
  if (needsName && decrypted.name) {
    updated.customerName = decrypted.name;
  }

  return updated;
}
