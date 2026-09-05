export const CANCEL_REASONS = [
  "simple_change_of_mind",
  "price_burden",
  "chose_other_product",
  "other",
] as const;

export type CancelReason = (typeof CANCEL_REASONS)[number];
