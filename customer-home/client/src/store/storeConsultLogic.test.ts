import { describe, it, expect } from "vitest";
import {
  validateConsultForm,
  buildStorePayload,
  consultErrorMessage,
} from "./storeConsultLogic";
import { STORE_TEXT } from "./storeTexts";

describe("storeConsultLogic", () => {
  const validValues = {
    name: "홍길동",
    phone: "010-1234-5678",
    consent: true,
    interestCategories: ["water-care", "air-care"],
  };

  it("정상 폼 검증 통과", () => {
    const res = validateConsultForm(validValues);
    expect(res.ok).toBe(true);
    expect(res.errors).toEqual({});
  });

  it("관심 품목 검증: 대문자, 1글자, 41자 거부 및 유효 slug 통과", () => {
    // 대문자 거부
    const resUpper = validateConsultForm({
      ...validValues,
      interestCategories: ["WATER-CARE"],
    });
    expect(resUpper.ok).toBe(false);
    expect(resUpper.errors.interestCategories).toBe(STORE_TEXT.interestError);

    // 1글자 거부
    const resShort = validateConsultForm({
      ...validValues,
      interestCategories: ["a"],
    });
    expect(resShort.ok).toBe(false);

    // 41자 거부
    const resLong = validateConsultForm({
      ...validValues,
      interestCategories: ["a".repeat(41)],
    });
    expect(resLong.ok).toBe(false);

    // 5개 초과 거부
    const resTooMany = validateConsultForm({
      ...validValues,
      interestCategories: ["c1", "c2", "c3", "c4", "c5", "c6"],
    });
    expect(resTooMany.ok).toBe(false);
  });

  it("이름, 전화번호, 필수 동의 검증", () => {
    expect(validateConsultForm({ ...validValues, name: "" }).ok).toBe(false);
    expect(validateConsultForm({ ...validValues, name: "길동".repeat(11) }).ok).toBe(false); // 22자
    expect(validateConsultForm({ ...validValues, phone: "1234" }).ok).toBe(false);
    expect(validateConsultForm({ ...validValues, consent: false }).ok).toBe(false);
    expect(validateConsultForm({ ...validValues, note: "a".repeat(41) }).ok).toBe(false);
  });

  it("페이로드 모양: source가 객체이며 필수 필드가 올바르게 채워짐", () => {
    const payload = buildStorePayload({
      values: validValues,
      intent: "apply",
      items: [{ productId: "p1", term: 60, careType: "visit" }],
      monthlyTotal: 30000,
      path: "/product/p1",
      referralCode: "ref123",
    });

    expect(typeof payload.source).toBe("object");
    expect(payload.source.channel).toBe("store");
    expect(payload.source.intent).toBe("apply");
    expect(payload.source.path).toBe("/product/p1");
    expect(payload.intakeIntent).toBe("apply");
    expect(payload.referralCode).toBe("REF123"); // 대문자 변환
    expect(payload.planJson.monthlyTotal).toBe(30000);
    expect(payload.planJson.productIds).toEqual(["p1"]);
    expect(payload.consent).toBe(true);
  });

  it("buildStorePayload는 planJson.preferredTimeUnset을 항상 true로 포함한다", () => {
    const payload = buildStorePayload({ values: validValues });
    expect(payload.planJson.preferredTimeUnset).toBe(true);
  });

  it("추천 코드: 빈 문자열, 공백, 33자 이상, 특수문자 포함 시 생략(undefined)", () => {
    const p1 = buildStorePayload({ values: validValues, referralCode: "" });
    expect(p1.referralCode).toBeUndefined();

    const p2 = buildStorePayload({ values: validValues, referralCode: "   " });
    expect(p2.referralCode).toBeUndefined();

    const p3 = buildStorePayload({ values: validValues, referralCode: "A".repeat(33) });
    expect(p3.referralCode).toBeUndefined();

    const p4 = buildStorePayload({ values: validValues, referralCode: "REF@CODE!" });
    expect(p4.referralCode).toBeUndefined();
  });

  it("오류 문구: TOO_MANY_REQUESTS 제한 오류 및 일반 오류 반환", () => {
    expect(consultErrorMessage(new Error("TOO_MANY_REQUESTS: rate limit"))).toBe(
      STORE_TEXT.rateLimitNotice
    );
    expect(consultErrorMessage({ code: "TOO_MANY_REQUESTS" })).toBe(
      STORE_TEXT.rateLimitNotice
    );
    expect(consultErrorMessage(new Error("Unknown DB Error"))).toBe(
      STORE_TEXT.generalError
    );
  });

  it("unknownPriceCount가 전달되면 planJson에 포함되고 미전달 시 생략됨", () => {
    const pWithUnknown = buildStorePayload({
      values: validValues,
      unknownPriceCount: 2,
    });
    expect(pWithUnknown.planJson.unknownPriceCount).toBe(2);

    const pWithoutUnknown = buildStorePayload({
      values: validValues,
    });
    expect(pWithoutUnknown.planJson.unknownPriceCount).toBeUndefined();
  });
});
