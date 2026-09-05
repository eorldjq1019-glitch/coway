export interface CommissionDefaults {
  perUnitKrw: number;
  byCategory: Record<string, number>;
  withholdingRate: number;
  asOf: string;
  selfRentalAllowed: boolean;
  isDefault: boolean;
}

export const DEFAULT_COMMISSION: CommissionDefaults = {
  perUnitKrw: 180000,
  byCategory: {},
  withholdingRate: 0.033,
  asOf: "2026-09",
  selfRentalAllowed: true,
  isDefault: true,
};
