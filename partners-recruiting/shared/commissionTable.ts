import { z } from "zod";

/**
 * 공식대리점에 보여 주는 커미션 단가표.
 *
 * **금액을 여기 적지 않는다.** 단가는 관리자(customer-home)가 저장한
 * Firestore `siteSettings/commission_tiers` 한 곳에만 있다.
 * 두 앱에 숫자를 각각 두면 한쪽만 고쳐졌을 때 파트너에게 틀린 금액을 보여 준다.
 * 이 파일은 그 값을 읽어 화면에 쓸 수 있는 모양인지 검사만 한다.
 */
export const COMMISSION_TRACKS = ["contract", "referral"] as const;
export type CommissionTrack = (typeof COMMISSION_TRACKS)[number];

export const TRACK_LABELS: Record<CommissionTrack, string> = {
  contract: "직접 계약",
  referral: "소개만 (상담은 본사가 진행)",
};

export const commissionTierRowSchema = z.object({
  track: z.enum(COMMISSION_TRACKS),
  minCount: z.number().int().min(0),
  perUnitKrw: z.number().int().min(0),
  label: z.string().min(1).max(40),
});

export type CommissionTierRow = z.infer<typeof commissionTierRowSchema>;

/**
 * 저장된 값을 단가표로 읽는다.
 * 갈래 정보가 없는 예전 형식이면 파트너에게 보여 줄 표가 아니므로 null을 준다.
 * (틀린 표를 보여 주느니 아무것도 안 보여 주는 편이 낫다.)
 */
export function parseCommissionTable(raw: unknown): CommissionTierRow[] | null {
  const parsed = z.array(commissionTierRowSchema).min(1).safeParse(raw);
  if (!parsed.success) return null;
  return parsed.data;
}

/** 한 갈래의 구간을 낮은 건수부터. 화면 표 순서 그대로다. */
export function rowsForTrack(table: CommissionTierRow[], track: CommissionTrack): CommissionTierRow[] {
  return table.filter((row) => row.track === track).sort((a, b) => a.minCount - b.minCount);
}
