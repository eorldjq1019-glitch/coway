import { describe, it, expect } from "vitest";
import { computeCommission, computeCurrentCommission, DEFAULT_COMMISSION_TIERS } from "./db/partnerSettings.js";
import { DEFAULT_COMMISSION_TABLE } from "../shared/commissionTiers.js";

describe("COWAY-FIX-C: commission.tracks.test.ts — 커미션 트랙 단일 계산 일원화", () => {
  it("Variant 1: 계약(contract) 트랙 구간별 수수료 단가 및 총액 검증 (11건→242만, 16건→400만)", () => {
    // 11건: 11~15건 구간 적용 -> 220,000원 * 11 = 2,420,000원 (242만원)
    const res11 = computeCommission(DEFAULT_COMMISSION_TABLE, 11);
    expect(res11.contractCount).toBe(11);
    expect(res11.contractPerUnit).toBe(220000);
    expect(res11.grossAmount).toBe(2420000);
    expect(res11.contractGross).toBe(2420000);

    // 16건: 16건 이상 구간 적용 -> 250,000원 * 16 = 4,000,000원 (400만원)
    const res16 = computeCommission(DEFAULT_COMMISSION_TABLE, { contract: 16 });
    expect(res16.contractCount).toBe(16);
    expect(res16.contractPerUnit).toBe(250000);
    expect(res16.grossAmount).toBe(4000000);
    expect(res16.contractGross).toBe(4000000);
  });

  it("Variant 2: 단순추천(referral) 트랙 분리 격리 검증 (1건→5만원)", () => {
    // referral 1건: 50,000원 * 1 = 50,000원 (계약 트랙 0건이어도 독립 산출)
    const resRef1 = computeCommission(DEFAULT_COMMISSION_TABLE, { contract: 0, referral: 1 });
    expect(resRef1.contractCount).toBe(0);
    expect(resRef1.referralCount).toBe(1);
    expect(resRef1.referralPerUnit).toBe(50000);
    expect(resRef1.referralGross).toBe(50000);
    expect(resRef1.grossAmount).toBe(50000);

    // 복합 건수: contract 11건 + referral 2건
    // (11 * 220,000) + (2 * 50,000) = 2,420,000 + 100,000 = 2,520,000원
    const resMixed = computeCommission(DEFAULT_COMMISSION_TABLE, { contract: 11, referral: 2 });
    expect(resMixed.contractGross).toBe(2420000);
    expect(resMixed.referralGross).toBe(100000);
    expect(resMixed.grossAmount).toBe(2520000);
  });

  it("Variant 3: 경계 조건(0건, 10건, 15건) 및 빈/잘못된 단가표 fallback 처리 검증", () => {
    // 0건: 기본 단가(200,000원), 총액 0원
    const res0 = computeCommission(DEFAULT_COMMISSION_TABLE, 0);
    expect(res0.contractCount).toBe(0);
    expect(res0.contractPerUnit).toBe(200000);
    expect(res0.grossAmount).toBe(0);

    // 10건: 1~10건 구간(200,000원) -> 2,000,000원
    const res10 = computeCommission(DEFAULT_COMMISSION_TABLE, 10);
    expect(res10.contractPerUnit).toBe(200000);
    expect(res10.grossAmount).toBe(2000000);

    // 15건: 11~15건 구간(220,000원) -> 3,300,000원
    const res15 = computeCommission(DEFAULT_COMMISSION_TABLE, 15);
    expect(res15.contractPerUnit).toBe(220000);
    expect(res15.grossAmount).toBe(3300000);

    // 빈 테이블 또는 null 전달 시 fail-closed: 수수료 CMS 미설정 예외 발생
    expect(() => computeCommission(null, 11)).toThrow("수수료 CMS 미설정");
    expect(() => computeCommission([], 16)).toThrow("수수료 CMS 미설정");

    // 음수나 소수 건수 전달 시 0 이상 정수로 안전 정규화
    const resInvalid = computeCommission(DEFAULT_COMMISSION_TABLE, -5 as any);
    expect(resInvalid.contractCount).toBe(0);
    expect(resInvalid.grossAmount).toBe(0);

    const resFloat = computeCommission(DEFAULT_COMMISSION_TABLE, 10.9 as any);
    expect(resFloat.contractCount).toBe(10);
    expect(resFloat.grossAmount).toBe(2000000);
  });
});
