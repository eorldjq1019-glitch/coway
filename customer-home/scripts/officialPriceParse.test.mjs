// C:/tmp/of1/customer-home/scripts/officialPriceParse.test.mjs
import { test } from "vitest";
import assert from "node:assert/strict";
import {
  parsePriceText,
  yearsLabelToMonths,
  careLabelToType,
  toIsoFromSeconds,
} from "./officialPriceParse.mjs";

test("officialPriceParse - parsePriceText 1번 실측 문장", () => {
  const text =
    "예상 렌탈료 월 51,900원 월 10,000원 렌탈료 12개월 10,000원! 렌탈료 납부 월부터 12개월간 청구되는 렌탈료이며, 13개월차부터 기본 약정 할인 렌탈료 월 47,900원이 청구됩니다.";
  const res = parsePriceText(text);
  assert.equal(res.baseFee, 51900);
  assert.equal(res.contractFee, 47900);
  assert.equal(res.promoFee, 10000);
  assert.equal(res.promoMonths, 12);
  assert.equal(res.monthlyFee, 47900);
});

test("officialPriceParse - parsePriceText 2번 실측 문장", () => {
  const text =
    "예상 렌탈료 월 58,900원 월 10,000원 렌탈료 6개월 10,000원! … 7개월차부터 기본 약정 할인 렌탈료 월 54,900원이 청구됩니다.";
  const res = parsePriceText(text);
  assert.equal(res.baseFee, 58900);
  assert.equal(res.contractFee, 54900);
  assert.equal(res.promoFee, 10000);
  assert.equal(res.promoMonths, 6);
  assert.equal(res.monthlyFee, 54900);
});

test("officialPriceParse - 행사/약정 문장 없이 단순 예상 렌탈료", () => {
  const text = "예상 렌탈료 월 23,900원 수량";
  const res = parsePriceText(text);
  assert.equal(res.baseFee, 23900);
  assert.equal(res.contractFee, null);
  assert.equal(res.promoFee, null);
  assert.equal(res.promoMonths, null);
  assert.equal(res.monthlyFee, 23900);
});

test("officialPriceParse - 숫자 없음 / 빈 문자열 / 비문자열", () => {
  const res1 = parsePriceText("렌탈 상품 정보 없음");
  assert.deepEqual(res1, {
    baseFee: null,
    contractFee: null,
    promoFee: null,
    promoMonths: null,
    monthlyFee: null,
  });

  const res2 = parsePriceText("");
  assert.deepEqual(res2, {
    baseFee: null,
    contractFee: null,
    promoFee: null,
    promoMonths: null,
    monthlyFee: null,
  });

  const res3 = parsePriceText(null);
  assert.deepEqual(res3, {
    baseFee: null,
    contractFee: null,
    promoFee: null,
    promoMonths: null,
    monthlyFee: null,
  });
});

test("yearsLabelToMonths - 정상 및 이상값", () => {
  assert.equal(yearsLabelToMonths("3년"), 36);
  assert.equal(yearsLabelToMonths("5년"), 60);
  assert.equal(yearsLabelToMonths("6년"), 72);
  assert.equal(yearsLabelToMonths("7년"), 84);
  assert.equal(yearsLabelToMonths("9년"), 108);
  assert.equal(yearsLabelToMonths("  6년 "), 72);
  assert.equal(yearsLabelToMonths("4년"), null);
  assert.equal(yearsLabelToMonths("10년"), null);
  assert.equal(yearsLabelToMonths(""), null);
  assert.equal(yearsLabelToMonths(null), null);
});

test("careLabelToType - 정상 및 이상값", () => {
  assert.equal(careLabelToType("방문관리"), "visit");
  assert.equal(careLabelToType("자가관리"), "self");
  assert.equal(careLabelToType(" 방문관리 "), "visit");
  assert.equal(careLabelToType("자가 관리"), null);
  assert.equal(careLabelToType("기타"), null);
  assert.equal(careLabelToType(null), null);
});

test("toIsoFromSeconds - 초 단위 실수 변환", () => {
  // 1700000000.123초 -> ms: 1700000000123
  const iso = toIsoFromSeconds(1700000000.123);
  assert.equal(iso, new Date(1700000000123).toISOString());
  assert.equal(toIsoFromSeconds(null), null);
  assert.equal(toIsoFromSeconds(NaN), null);
});
