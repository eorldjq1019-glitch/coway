import { normalizePhone } from "@/lib/phone";

export interface ConsultValidationInput {
  phone: string;
  bookingDate?: Date;
  bookingTime?: string;
  consentAgreed?: boolean;
}

export interface ConsultFieldErrors {
  phone?: string;
  datetime?: string;
}

export function validateConsultForm(input: ConsultValidationInput): ConsultFieldErrors {
  const errors: ConsultFieldErrors = {};

  if (!input.phone || !normalizePhone(input.phone)) {
    errors.phone = "consult.errors.phone";
  }

  if (!input.bookingDate || !input.bookingTime) {
    errors.datetime = "consult.errors.datetime";
  }

  return errors;
}

export function useConsultValidation() {
  return {
    validate: validateConsultForm,
  };
}
