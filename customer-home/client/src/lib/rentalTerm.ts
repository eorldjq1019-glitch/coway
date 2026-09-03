export const RENTAL_TERMS = [36, 60, 72] as const;
export type RentalTerm = (typeof RENTAL_TERMS)[number];

export function isRentalTerm(value: unknown): value is RentalTerm {
  return typeof value === "number" && (RENTAL_TERMS as readonly number[]).includes(value);
}

export function parseLegacyTerm(term: string | number | undefined | null): RentalTerm {
  if (typeof term === "number" && isRentalTerm(term)) {
    return term;
  }
  if (typeof term === "string") {
    const trimmed = term.trim();
    if (trimmed.includes("3") || trimmed === "36") return 36;
    if (trimmed.includes("5") || trimmed === "60") return 60;
    if (trimmed.includes("6") || trimmed === "72") return 72;
  }
  return 60; // 기본 60개월(5년)
}

export function termToYears(term: RentalTerm): number {
  return Math.round(term / 12);
}

export function formatTerm(term: RentalTerm, t?: (key: string, options?: any) => string): string {
  const months = term;
  const years = termToYears(term);
  if (t) {
    return t("rental.term.months", { months, years, defaultValue: `${years}년 (${months}개월)` });
  }
  return `${years}년 (${months}개월)`;
}
