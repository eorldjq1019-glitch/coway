import { PRIVACY_CONSENT_VERSION } from "@shared/privacyConsent";
import {
  validateConsultationForm,
  type ConsultationFormErrors,
  type ConsultationFormValues,
} from "@/lib/consultationForm";

export interface RawInquiryForm {
  name: string;
  phone: string;
  time: string;
  via: string;
  consent: boolean;
  website?: string;
}

export type InquiryErrors = {
  name?: string;
  phone?: string;
  time?: string;
  via?: string;
  consent?: string;
};

export function mapContactMethod(via: string): "전화" | "문자 메시지" | "카카오톡" {
  if (via === "문자" || via === "문자 메시지") return "문자 메시지";
  if (via === "카카오톡") return "카카오톡";
  return "전화";
}

export function validateInquiryForm(form: RawInquiryForm): InquiryErrors {
  const values: ConsultationFormValues = {
    name: form.name,
    phone: form.phone,
    preferredTime: form.time,
    preferredContactMethod: form.via ? mapContactMethod(form.via) : "",
    consent: form.consent,
  };

  const consultationErrors: ConsultationFormErrors = validateConsultationForm(values);
  const errors: InquiryErrors = {};

  if (consultationErrors.name) errors.name = consultationErrors.name;
  if (consultationErrors.phone) errors.phone = consultationErrors.phone;
  if (consultationErrors.preferredTime) errors.time = consultationErrors.preferredTime;
  if (consultationErrors.preferredContactMethod) errors.via = consultationErrors.preferredContactMethod;
  if (consultationErrors.consent) errors.consent = consultationErrors.consent;

  return errors;
}

export function buildInquiryPayload(
  form: RawInquiryForm,
  attribution: Record<string, unknown>,
  idempotencyKey: string
): {
  name: string;
  phone: string;
  preferredTime: string;
  preferredContactMethod: "전화" | "문자 메시지" | "카카오톡";
  consent: boolean;
  consentVersion: string;
  idempotencyKey: string;
  website?: string;
  [key: string]: unknown;
} {
  const preferredContactMethod = mapContactMethod(form.via);

  return {
    name: form.name.trim(),
    phone: form.phone,
    preferredTime: form.time,
    preferredContactMethod,
    consent: true,
    consentVersion: PRIVACY_CONSENT_VERSION,
    idempotencyKey,
    ...(form.website?.trim() ? { website: form.website.trim() } : {}),
    ...attribution,
  };
}
