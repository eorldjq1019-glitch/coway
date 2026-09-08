import { describe, it, expect } from "vitest";
import {
  DEFAULT_COMMISSION_TABLE,
  commissionTableSchema,
  commissionPerUnit,
  commissionGross,
  resolveCommissionTier,
  tiersForTrack,
  normalizeCommissionTable,
} from "./commissionTiers";

describe("파트너스 커미션 단가표 (2026-09-08 확정)", () => {
  it("1. 계약 갈래 단가는 구간별로 20만/22만/25만원이다", () => {
    expect(commissionPerUnit("contract", 0)).toBe(200000);
    expect(commissionPerUnit("contract", 5)).toBe(200000);
    expect(commissionPerUnit("contract", 10)).toBe(200000);
    expect(commissionPerUnit("contract", 11)).toBe(220000);
    expect(commissionPerUnit("contract", 15)).toBe(220000);
    expect(commissionPerUnit("contract", 16)).toBe(250000);
    expect(commissionPerUnit("contract", 99)).toBe(250000);
  });

  it("2. 소개 갈래 단가는 구간별로 5만/7만/10만원이다", () => {
    expect(commissionPerUnit("referral", 0)).toBe(50000);
    expect(commissionPerUnit("referral", 10)).toBe(50000);
    expect(commissionPerUnit("referral", 11)).toBe(70000);
    expect(commissionPerUnit("referral", 15)).toBe(70000);
    expect(commissionPerUnit("referral", 16)).toBe(100000);
  });

  it("3. 16건은 상위 구간으로 잡는다 (원안의 11~16 / 16이상 겹침 해소)", () => {
    expect(resolveCommissionTier("contract", 16)?.minCount).toBe(16);
    expect(resolveCommissionTier("referral", 16)?.minCount).toBe(16);
    expect(resolveCommissionTier("contract", 15)?.minCount).toBe(11);
  });

  it("4. 두 갈래는 각자 등급을 매긴다 (합산 금지)", () => {
    // 계약 12건 + 소개 4건: 계약은 11구간, 소개는 0구간이어야 한다.
    expect(commissionPerUnit("contract", 12)).toBe(220000);
    expect(commissionPerUnit("referral", 4)).toBe(50000);
    // 합산했다면 소개가 16건 구간(10만원)으로 잘못 올라갔을 것이다.
    expect(commissionPerUnit("referral", 4)).not.toBe(100000);
  });

  it("5. 총액은 건수 × 단가다", () => {
    expect(commissionGross("contract", 12)).toBe(12 * 220000);
    expect(commissionGross("referral", 20)).toBe(20 * 100000);
    expect(commissionGross("contract", 0)).toBe(0);
  });

  it("6. 음수·소수·비정상 건수는 안전하게 좁힌다", () => {
    expect(commissionGross("contract", -5)).toBe(0);
    expect(commissionGross("contract", 11.9)).toBe(11 * 220000);
    expect(commissionGross("contract", Number.NaN)).toBe(0);
  });

  it("7. 갈래가 표에 없으면 0원을 주지 않고 던진다", () => {
    const onlyContract = DEFAULT_COMMISSION_TABLE.filter((r) => r.track === "contract");
    expect(() => commissionPerUnit("referral", 5, onlyContract)).toThrow();
  });

  it("8. 기본 표는 스키마를 통과하고 갈래마다 3구간이다", () => {
    expect(commissionTableSchema.safeParse(DEFAULT_COMMISSION_TABLE).success).toBe(true);
    expect(tiersForTrack("contract")).toHaveLength(3);
    expect(tiersForTrack("referral")).toHaveLength(3);
    // 화면 표에 쓰이므로 낮은 건수부터 정렬돼야 한다.
    expect(tiersForTrack("contract").map((r) => r.minCount)).toEqual([0, 11, 16]);
  });

  it("9. 소개 단가는 어느 구간에서도 계약 단가를 넘지 않는다", () => {
    for (const count of [0, 5, 11, 16, 40]) {
      expect(commissionPerUnit("referral", count)).toBeLessThan(commissionPerUnit("contract", count));
    }
  });

  it("10. 새 형식 표는 그대로 통과한다", () => {
    expect(normalizeCommissionTable(DEFAULT_COMMISSION_TABLE)).toEqual(DEFAULT_COMMISSION_TABLE);
  });

  it("11. 예전 형식(minLeads/perUnitKrw)은 계약 갈래로 옮기고 소개 구간을 채운다", () => {
    const old = [
      { name: "Standard", rate: 0.1, minLeads: 0, perUnitKrw: 180000 },
      { name: "Master", rate: 0.15, minLeads: 15, perUnitKrw: 240000 },
    ];
    const table = normalizeCommissionTable(old);
    expect(table).not.toBeNull();
    expect(commissionPerUnit("contract", 0, table ?? [])).toBe(180000);
    expect(commissionPerUnit("contract", 15, table ?? [])).toBe(240000);
    // 옛 표에 없던 소개 갈래도 지급이 가능해야 한다.
    expect(commissionPerUnit("referral", 16, table ?? [])).toBe(100000);
  });

  it("12. 금액을 알 수 없는 값은 표로 인정하지 않는다", () => {
    // rate만 있고 단가가 없으면 금액을 추측할 수 없다.
    expect(normalizeCommissionTable([{ name: "Standard", rate: 0.1, minLeads: 0 }])).toBeNull();
    expect(normalizeCommissionTable([])).toBeNull();
    expect(normalizeCommissionTable(null)).toBeNull();
    expect(normalizeCommissionTable("[]")).toBeNull();
  });
});
