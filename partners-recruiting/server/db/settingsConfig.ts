import { getSetting } from "./core.js";
import {
  recruitingClaimsSchema,
  businessInfoSchema,
  commissionConfigSchema,
  type RecruitingClaims,
  type BusinessInfo,
  type CommissionConfig,
} from "../partnersSchemas.js";
import { parseCommissionTable, type CommissionTierRow } from "../../shared/commissionTable.js";

/**
 * 관리자(customer-home)가 저장한 커미션 단가표를 읽는다.
 * 같은 Firestore의 `siteSettings/commission_tiers` 한 곳이 유일한 출처다.
 * 못 읽으면 null을 주고 화면은 표를 감춘다. 기본 금액으로 대신 채우지 않는다.
 */
export async function getCommissionTable(): Promise<CommissionTierRow[] | null> {
  const raw = await getSetting("commission_tiers");
  if (!raw) return null;
  try {
    return parseCommissionTable(typeof raw === "string" ? JSON.parse(raw) : raw);
  } catch {
    return null;
  }
}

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
