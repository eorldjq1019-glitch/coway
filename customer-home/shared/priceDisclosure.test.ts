import { describe, it, expect } from "vitest";
import {
  getPriceDisclosure,
  formatDisclosure,
  formatAsOfDate,
} from "./priceDisclosure.js";

describe("shared/priceDisclosure", () => {
  it("1. 가격표 없음 / null / 빈 셀 / 0원만 있는 경우 null 반환", () => {
    expect(getPriceDisclosure(null)).toBeNull();
    expect(getPriceDisclosure(undefined)).toBeNull();
    expect(getPriceDisclosure({})).toBeNull();
    expect(getPriceDisclosure({ cells: {} })).toBeNull();
    expect(
      getPriceDisclosure({
        cells: {
          "general:60:visit": { monthlyFee: 0 },
          "general:36:self": { monthlyFee: -100 },
        },
      })
    ).toBeNull();
  });

  it("2. 0원 셀 섞임 시 0원은 무시하고 0원 초과 최저가 셀 선택", () => {
    const pt = {
      cells: {
        "general:60:visit": { monthlyFee: 0 },
        "general:60:self": { monthlyFee: 29900 },
        "general:36:visit": { monthlyFee: 33900 },
      },
    };
    const res = getPriceDisclosure(pt);
    expect(res).not.toBeNull();
    expect(res?.monthlyFee).toBe(29900);
    expect(res?.termMonths).toBe(60);
    expect(res?.careType).toBe("self");
    expect(res?.totalRental).toBe(29900 * 60);
  });

  it("3. 같은 최저가 동점 시 약정 긴 것 우선, 약정도 같으면 방문 우선", () => {
    // 36개월 vs 60개월 동점 -> 60개월 선택
    const pt1 = {
      cells: {
        "general:36:visit": { monthlyFee: 29900 },
        "general:60:visit": { monthlyFee: 29900 },
      },
    };
    const res1 = getPriceDisclosure(pt1);
    expect(res1?.termMonths).toBe(60);

    // 같은 60개월에 self vs visit 동점 -> visit(방문) 우선
    const pt2 = {
      cells: {
        "general:60:self": { monthlyFee: 29900 },
        "general:60:visit": { monthlyFee: 29900 },
      },
    };
    const res2 = getPriceDisclosure(pt2);
    expect(res2?.careType).toBe("visit");
  });

  it("4. 프로모션 월 요금(promoFee·promoMonths) 반영 총액 계산", () => {
    const pt = {
      cells: {
        "general:60:visit": {
          monthlyFee: 29900,
          promoFee: 14950,
          promoMonths: 6,
        },
      },
    };
    const res = getPriceDisclosure(pt);
    expect(res?.monthlyFee).toBe(29900);
    expect(res?.promo).toEqual({ fee: 14950, months: 6 });
    // 14950 * 6 + 29900 * 54 = 89700 + 1614600 = 1704300
    expect(res?.totalRental).toBe(14950 * 6 + 29900 * 54);
  });

  it("5. asOf 우선순위: priceTable.updatedAt > fallbackAsOf > 없음(null)", () => {
    const ptWithBoth = {
      updatedAt: "2026-10-18T09:00:00.000Z",
      cells: { "general:60:visit": { monthlyFee: 29900 } },
    };
    const res1 = getPriceDisclosure(ptWithBoth, { fallbackAsOf: "2026-10-15" });
    expect(res1?.asOf).toBe("2026.10.18");

    const ptFallbackOnly = {
      cells: { "general:60:visit": { monthlyFee: 29900 } },
    };
    const res2 = getPriceDisclosure(ptFallbackOnly, { fallbackAsOf: "2026-10-15" });
    expect(res2?.asOf).toBe("2026.10.15");

    const ptNone = {
      cells: { "general:60:visit": { monthlyFee: 29900 } },
    };
    const res3 = getPriceDisclosure(ptNone);
    expect(res3?.asOf).toBeNull();
  });

  it("6. formatDisclosure 문자열 3가지 형식 검증", () => {
    const dWithAsOf = {
      monthlyFee: 29900,
      termMonths: 60,
      careType: "visit",
      totalRental: 1794000,
      asOf: "2026.10.18",
    };
    expect(formatDisclosure(dWithAsOf)).toBe(
      "60개월·방문관리 기준 · 총 1,794,000원 · 2026.10.18 기준"
    );

    const dWithoutAsOf = {
      monthlyFee: 29900,
      termMonths: 60,
      careType: "visit",
      totalRental: 1794000,
      asOf: null,
    };
    expect(formatDisclosure(dWithoutAsOf)).toBe(
      "60개월·방문관리 기준 · 총 1,794,000원"
    );

    const dCompact = {
      monthlyFee: 29900,
      termMonths: 60,
      careType: "self",
      totalRental: 1794000,
      asOf: "2026.10.18",
    };
    expect(formatDisclosure(dCompact, { compact: true })).toBe(
      "60개월 · 총 1,794,000원"
    );
  });

  it("7. formatAsOfDate 변환 포맷 검증", () => {
    expect(formatAsOfDate("2026-10-18")).toBe("2026.10.18");
    expect(formatAsOfDate("2026.10.18")).toBe("2026.10.18");
    expect(formatAsOfDate("2026-10-18T12:00:00.000Z")).toBe("2026.10.18");
    expect(formatAsOfDate(null)).toBeNull();
    expect(formatAsOfDate("invalid-date")).toBeNull();
    expect(formatAsOfDate("2026-10-18T15:30:00Z")).toBe("2026.10.19");
    expect(formatAsOfDate("2026-10-18T14:59:59Z")).toBe("2026.10.18");
    expect(formatAsOfDate(new Date("2026-10-18T15:30:00Z"))).toBe("2026.10.19");
    expect(formatAsOfDate(undefined)).toBeNull();
    expect(formatAsOfDate("")).toBeNull();
    expect(formatAsOfDate(Number.NaN)).toBeNull();
  });

  it("8. formatAsOfDate Firestore Timestamp 및 seconds/_seconds 객체 지원 (시험 3건)", () => {
    // 1) toDate() 메서드를 가진 Timestamp 객체
    const tsObj = { toDate: () => new Date("2026-10-18T15:30:00Z") };
    expect(formatAsOfDate(tsObj)).toBe("2026.10.19");

    // 2) { seconds } 객체
    const secondsObj = { seconds: 1792337400 };
    expect(formatAsOfDate(secondsObj)).toBe("2026.10.19");

    // 3) { _seconds } 객체
    const underscoreSecondsObj = { _seconds: 1792337400 };
    expect(formatAsOfDate(underscoreSecondsObj)).toBe("2026.10.19");
  });

  it("9. formatDisclosure registrationFee > 0 일 때 '· 등록비 {N}원 별도' 표기 (기준일 조각 앞)", () => {
    const dWithRegFeeAndAsOf = {
      monthlyFee: 54400,
      termMonths: 60,
      careType: "visit",
      totalRental: 3264000,
      asOf: "2026.10.19",
      registrationFee: 100000,
    };
    expect(formatDisclosure(dWithRegFeeAndAsOf)).toBe(
      "60개월·방문관리 기준 · 총 3,264,000원 · 등록비 100,000원 별도 · 2026.10.19 기준"
    );

    const dWithRegFeeNoAsOf = {
      monthlyFee: 54400,
      termMonths: 60,
      careType: "visit",
      totalRental: 3264000,
      asOf: null,
      registrationFee: 100000,
    };
    expect(formatDisclosure(dWithRegFeeNoAsOf)).toBe(
      "60개월·방문관리 기준 · 총 3,264,000원 · 등록비 100,000원 별도"
    );

    const dZeroRegFee = {
      monthlyFee: 54400,
      termMonths: 60,
      careType: "visit",
      totalRental: 3264000,
      asOf: "2026.10.19",
      registrationFee: 0,
    };
    expect(formatDisclosure(dZeroRegFee)).toBe(
      "60개월·방문관리 기준 · 총 3,264,000원 · 2026.10.19 기준"
    );
  });
});
