import { describe, expect, it } from "vitest";
import { calculateCareSchedule, addMonths } from "./careSchedule";

describe("M24: 관리 일정 미리보기 산식 검증 (careSchedule.test.ts)", () => {
  it("1. 주기 계산: 방문관리(4개월)와 셀프관리(6개월)의 첫 케어 일정이 정확히 산출된다", () => {
    const baseDate = new Date("2026-03-01T00:00:00Z");

    // 방문관리 (cycle: 4개월, installLeadDays: 5)
    const visitSchedule = calculateCareSchedule({
      baseDate,
      careType: "visit",
      installLeadDays: 5,
    });
    const firstVisit = visitSchedule.find((s) => s.id === "first_care");
    expect(firstVisit?.monthOffset).toBe(4);
    expect(firstVisit?.description).toContain("방문");

    // 셀프관리 (cycle: 6개월)
    const selfSchedule = calculateCareSchedule({
      baseDate,
      careType: "self",
      installLeadDays: 5,
    });
    const firstSelf = selfSchedule.find((s) => s.id === "first_care");
    expect(firstSelf?.monthOffset).toBe(6);
    expect(firstSelf?.description).toContain("배송");
  });

  it("2. 월말 경계: 1월 31일 기준 1개월 후는 2월 28일(말일)로 안전하게 보정된다", () => {
    const jan31 = new Date("2026-01-31T00:00:00Z");
    const febNext = addMonths(jan31, 1);
    expect(febNext.getMonth()).toBe(1); // 2월 (0-indexed 1)
    expect(febNext.getDate()).toBe(28); // 2026년 2월은 28일까지
  });

  it("3. 3년 약정 시 소유권 이전: 36개월 약정도 60개월차에 소유권 이전이 설정된다", () => {
    const baseDate = new Date("2026-03-01T00:00:00Z");
    const schedule = calculateCareSchedule({
      baseDate,
      termMonths: 36, // 3년 약정
    });

    const termEndStage = schedule.find((s) => s.id === "term_end");
    expect(termEndStage?.monthOffset).toBe(36);

    const ownershipStage = schedule.find((s) => s.id === "ownership_transfer");
    expect(ownershipStage?.monthOffset).toBe(60); // 3년 약정이어도 60개월차 소유권 무상 양도
  });

  it("4. 설치 리드타임: installLeadDays(기본 5일)가 설치 완료일에 반영된다", () => {
    const baseDate = new Date("2026-05-10T00:00:00Z");
    const schedule = calculateCareSchedule({
      baseDate,
      installLeadDays: 5,
    });

    const installStage = schedule.find((s) => s.id === "install");
    expect(installStage).toBeDefined();
    // 5월 10일 + 5일 -> 5월 15일
    expect(installStage?.date.getDate()).toBe(15);
  });
});
