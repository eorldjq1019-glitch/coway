import { z } from "zod";

/**
 * 파트너스 커미션 단가표 (2026-09-08 사장님 확정).
 *
 * 보상은 두 갈래다.
 * - contract: 파트너가 직접 성사시킨 계약
 * - referral: 전화번호만 넘기고 상담은 본사가 진행(관리자 수기등록)
 *
 * 두 갈래는 **각자** 건수를 세어 각자 등급을 매긴다. 합산하지 않는다.
 * 등급은 "건수가 minCount 이상인 것 중 가장 높은 구간"으로 정한다.
 * 그래서 16건은 11 구간이 아니라 16 구간(최상위)에 잡힌다.
 */
export const COMMISSION_TRACKS = ["contract", "referral"] as const;
export type CommissionTrack = (typeof COMMISSION_TRACKS)[number];

export const commissionTrackSchema = z.enum(COMMISSION_TRACKS);

export const commissionTierRowSchema = z.object({
  track: commissionTrackSchema,
  /** 이 단가가 적용되기 시작하는 건수 */
  minCount: z.number().int().min(0),
  /** 건당 지급액(원) */
  perUnitKrw: z.number().int().min(0),
  label: z.string().min(1).max(40),
});

export type CommissionTierRow = z.infer<typeof commissionTierRowSchema>;

export const commissionTableSchema = z.array(commissionTierRowSchema).min(1);

export const TRACK_LABELS: Record<CommissionTrack, string> = {
  contract: "계약",
  referral: "소개",
};

export const DEFAULT_COMMISSION_TABLE: CommissionTierRow[] = [
  { track: "contract", minCount: 0, perUnitKrw: 200000, label: "10건 이하" },
  { track: "contract", minCount: 11, perUnitKrw: 220000, label: "11~15건" },
  { track: "contract", minCount: 16, perUnitKrw: 250000, label: "16건 이상" },
  { track: "referral", minCount: 0, perUnitKrw: 50000, label: "10건 이하" },
  { track: "referral", minCount: 11, perUnitKrw: 70000, label: "11~15건" },
  { track: "referral", minCount: 16, perUnitKrw: 100000, label: "16건 이상" },
];

/**
 * CMS에 저장된 값을 단가표로 정규화한다.
 *
 * 예전 형식(`{ name, rate, minLeads, perUnitKrw }`)이 그대로 남아 있을 수 있어서
 * 그것도 받아 계약 갈래로 옮긴다. 저장된 값을 못 읽으면 null을 돌려주고,
 * 호출부가 기본 표로 조용히 넘어가지 않고 판단하게 한다.
 */
export function normalizeCommissionTable(raw: unknown): CommissionTierRow[] | null {
  if (!Array.isArray(raw) || raw.length === 0) return null;

  const modern = commissionTableSchema.safeParse(raw);
  if (modern.success) return modern.data;

  const legacy: CommissionTierRow[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    const perUnitKrw = row.perUnitKrw;
    const minCount = row.minLeads;
    // 단가가 없는 옛 행(rate만 있는 행)은 금액을 추측할 수 없으므로 버린다.
    if (typeof perUnitKrw !== "number" || !Number.isFinite(perUnitKrw)) continue;
    if (typeof minCount !== "number" || !Number.isFinite(minCount)) continue;
    legacy.push({
      track: "contract",
      minCount: Math.max(0, Math.floor(minCount)),
      perUnitKrw: Math.max(0, Math.round(perUnitKrw)),
      label: typeof row.name === "string" && row.name ? row.name : `${Math.floor(minCount)}건 이상`,
    });
  }
  if (legacy.length === 0) return null;

  // 옛 표에는 소개 갈래가 없다. 기본 소개 구간을 붙여 지급이 비지 않게 한다.
  return [...legacy, ...tiersForTrack("referral", DEFAULT_COMMISSION_TABLE)];
}

/** 한 갈래의 구간을 낮은 건수부터 정렬해 돌려준다. 화면 표에 그대로 쓴다. */
export function tiersForTrack(track: CommissionTrack, table: CommissionTierRow[] = DEFAULT_COMMISSION_TABLE): CommissionTierRow[] {
  return table.filter((row) => row.track === track).sort((a, b) => a.minCount - b.minCount);
}

/**
 * 건수에 맞는 구간을 고른다.
 * 표에 해당 갈래가 아예 없으면 null. 호출부가 조용히 0원을 지급하지 않도록 예외를 강요한다.
 */
export function resolveCommissionTier(
  track: CommissionTrack,
  count: number,
  table: CommissionTierRow[] = DEFAULT_COMMISSION_TABLE,
): CommissionTierRow | null {
  const rows = tiersForTrack(track, table);
  if (rows.length === 0) return null;
  const safeCount = Number.isFinite(count) ? Math.max(0, Math.floor(count)) : 0;
  let matched: CommissionTierRow | null = null;
  for (const row of rows) {
    if (safeCount >= row.minCount) matched = row;
  }
  // 가장 낮은 구간의 minCount보다도 적으면 그 구간을 쓴다(지급 누락 방지).
  return matched ?? rows[0];
}

/** 건당 단가. 표에 갈래가 없으면 0을 주지 않고 던진다. */
export function commissionPerUnit(
  track: CommissionTrack,
  count: number,
  table: CommissionTierRow[] = DEFAULT_COMMISSION_TABLE,
): number {
  const tier = resolveCommissionTier(track, count, table);
  if (!tier) throw new Error(`커미션 단가표에 '${track}' 구간이 없습니다.`);
  return tier.perUnitKrw;
}

/** 한 갈래의 지급 총액(세전). 원천징수는 computeReferralPayout이 따로 한다. */
export function commissionGross(
  track: CommissionTrack,
  count: number,
  table: CommissionTierRow[] = DEFAULT_COMMISSION_TABLE,
): number {
  const safeCount = Number.isFinite(count) ? Math.max(0, Math.floor(count)) : 0;
  return safeCount * commissionPerUnit(track, safeCount, table);
}
