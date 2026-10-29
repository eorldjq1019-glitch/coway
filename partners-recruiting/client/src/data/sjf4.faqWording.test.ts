import { describe, it, expect } from "vitest";
import { fallbackFaqs } from "./faqFallback";

const EXPECTED_IDS = [
  "faq-cost",
  "faq-what",
  "faq-mlm",
  "faq-payout",
  "eligibility",
  "anyone",
  "insurance",
  "faq-work-notice",
  "faq-work-insurance",
  "faq-work-freedom",
];

const NEW_ELIGIBILITY_ANSWER =
  "만 19세 이상 내국인이라면 성별·연령·학력·경력·직업과 관계없이 지원할 수 있어요. 활동 승인 여부는 담당자 상담 후 결정돼요.";
const NEW_ANYONE_ANSWER =
  "상담 신청을 하시면 담당자가 배정되어 활동 방법부터 수수료 정산까지 안내해 드려요. 다만 활동 성과는 개인마다 다를 수 있어요.";
const NEW_WORK_NOTICE_ANSWER =
  "활동 수입은 3.3% 사업소득으로 처리되며, 회사가 현재 직장에 따로 알리지는 않아요. 다만 연간 소득 규모에 따라 종합소득세 신고나 건강보험료 산정에 반영될 수 있으니 자세한 내용은 세무 전문가와 확인해 주세요.";
const NEW_WORK_INSURANCE_ANSWER =
  "일반적으로 현재 직장의 4대보험 자격에는 영향이 없어요. 다만 사업소득이 일정 금액을 넘으면 건강보험료(소득월액 보험료)가 추가로 부과될 수 있어 개인 상황에 따라 확인이 필요해요.";

describe("PL-SJF4: 세컨드잡 FAQ 단정 표현 배제 및 조건부 문구 검증", () => {
  it("전체 id 순서가 이전과 동일하게 유지된다", () => {
    const actualIds = fallbackFaqs.map((f) => f.id);
    expect(actualIds).toEqual(EXPECTED_IDS);
  });

  it("단정 표현이 fallbackFaqs 전체 answer 어디에도 포함되지 않는다", () => {
    const allAnswers = fallbackFaqs.map((f) => f.answer).join("\n");
    expect(allAnswers).not.toContain("누구나 지원할 수");
    expect(allAnswers).not.toContain("어려움이 없도록");
    expect(allAnswers).not.toContain("통보되지 않습니다");
    expect(allAnswers).not.toContain("안심하고");
  });

  it("새로운 조건부 안내 문장 4개가 정확히 들어 있다", () => {
    const faqMap = new Map(fallbackFaqs.map((f) => [f.id, f.answer]));

    expect(faqMap.get("eligibility")).toBe(NEW_ELIGIBILITY_ANSWER);
    expect(faqMap.get("anyone")).toBe(NEW_ANYONE_ANSWER);
    expect(faqMap.get("faq-work-notice")).toBe(NEW_WORK_NOTICE_ANSWER);
    expect(faqMap.get("faq-work-insurance")).toBe(NEW_WORK_INSURANCE_ANSWER);
  });
});
