import { resolveCategoryAlias } from "@shared/categoryLabels";
import type { STORE_TEXT } from "./storeTexts";

export type ReviewFormErrorKey =
  | "reviewRatingRequired"
  | "reviewAuthorRequired"
  | "reviewBodyMinLength"
  | "reviewBodyMaxLength"
  | "reviewConsentRequired";

export interface ReviewFormInput {
  rating: number;
  authorName: string;
  body: string;
  consent: boolean;
}

export function reviewFormErrors(input: ReviewFormInput): ReviewFormErrorKey[] {
  const errors: ReviewFormErrorKey[] = [];

  if (!input.rating || input.rating < 1 || input.rating > 5) {
    errors.push("reviewRatingRequired");
  }

  const trimmedAuthor = (input.authorName || "").trim();
  if (trimmedAuthor.length === 0) {
    errors.push("reviewAuthorRequired");
  }

  const trimmedBody = (input.body || "").trim();
  if (trimmedBody.length < 20) {
    errors.push("reviewBodyMinLength");
  } else if (trimmedBody.length > 1000) {
    errors.push("reviewBodyMaxLength");
  }

  if (input.consent !== true) {
    errors.push("reviewConsentRequired");
  }

  return errors;
}

export function canWriteReview(productCategory?: string | null): boolean {
  if (!productCategory) return true;
  const norm = resolveCategoryAlias(productCategory);
  if (norm === "안마베드") return false;
  return true;
}
