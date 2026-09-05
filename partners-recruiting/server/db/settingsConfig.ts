import { getSetting } from "./core.js";
import {
  recruitingClaimsSchema,
  businessInfoSchema,
  commissionConfigSchema,
  type RecruitingClaims,
  type BusinessInfo,
  type CommissionConfig,
} from "../partnersSchemas.js";

export async function getRecruitingClaims(): Promise<RecruitingClaims | null> {
  const raw = await getSetting("recruitingClaims");
  if (!raw) return null;
  try {
    const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
    const validated = recruitingClaimsSchema.safeParse(parsed);
    return validated.success ? validated.data : null;
  } catch {
    return null;
  }
}

export async function getBusinessInfo(): Promise<BusinessInfo | null> {
  const raw = await getSetting("businessInfo");
  if (!raw) return null;
  try {
    const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
    const validated = businessInfoSchema.safeParse(parsed);
    return validated.success ? validated.data : null;
  } catch {
    return null;
  }
}

import { DEFAULT_COMMISSION } from "../../shared/commissionDefaults.js";

export async function getCommissionConfig(): Promise<(CommissionConfig & { selfRentalAllowed?: boolean; isDefault?: boolean }) | null> {
  const raw = await getSetting("commission");
  if (!raw) return DEFAULT_COMMISSION;
  try {
    const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
    const validated = commissionConfigSchema.safeParse(parsed);
    if (!validated.success || validated.data.perUnitKrw == null) {
      return DEFAULT_COMMISSION;
    }
    return {
      ...validated.data,
      selfRentalAllowed: (parsed as any)?.selfRentalAllowed ?? true,
      isDefault: false,
    };
  } catch {
    return DEFAULT_COMMISSION;
  }
}
