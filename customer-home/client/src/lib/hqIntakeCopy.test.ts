import { describe, it, expect } from "vitest";
import { buildHqIntakeCopy, getNextBusinessDay, isKrHoliday } from "./hqIntakeCopy.js";

describe("M50: hqIntakeCopy Unit Tests", () => {
  const mockFields = [
    { field: { key: "phone", label: "연락처", hqOrder: 3 }, value: "010-1234-5678" },
    { field: { key: "name", label: "고객명", hqOrder: 1 }, value: "홍길동" },
    { field: { key: "address", label: "설치주소", hqOrder: 2 }, value: "서울시 강남구" },
    { field: { key: "bankAccount", label: "환불계좌", type: "sensitive", hqOrder: 4 }, value: "110-123-456789" },
  ];

  it("hqOrder 순서대로 라벨: 값 줄바꿈 텍스트를 생성한다", () => {
    const output = buildHqIntakeCopy(mockFields);
    const lines = output.split("\n");
    expect(lines[0]).toBe("고객명: 홍길동");
    expect(lines[1]).toBe("설치주소: 서울시 강남구");
    expect(lines[2]).toBe("연락처: 010-1234-5678");
    expect(lines[3]).toContain("환불계좌: ****-****-6789");
  });

  it("민감정보 필드는 revealSensitive 옵션 없이 복사 시 마스킹된다", () => {
    const masked = buildHqIntakeCopy(mockFields, { revealSensitive: false });
    expect(masked).toContain("****-****-6789");
    expect(masked).not.toContain("110-123-456789");

    const revealed = buildHqIntakeCopy(mockFields, { revealSensitive: true });
    expect(revealed).toContain("110-123-456789");
  });

  it("16시 이전 접수 시 다음 영업일을 올바르게 계산한다 (주말 건너뛰기)", () => {
    // 2026년 9월 4일 금요일 10:00 (KST)
    const friMorning = new Date("2026-09-04T01:00:00.000Z"); // UTC 01:00 = KST 10:00
    const nextBiz = getNextBusinessDay(friMorning);
    // 금요일 16시 이전 -> 다음 영업일은 9월 7일 월요일
    expect(nextBiz.getDay()).toBe(1); // 월요일
  });

  it("공휴일 판정이 올바르게 동작한다", () => {
    const holiday = new Date("2026-01-01T00:00:00.000Z");
    expect(isKrHoliday(holiday)).toBe(true);

    const normalDay = new Date("2026-01-02T00:00:00.000Z");
    expect(isKrHoliday(normalDay)).toBe(false);
  });
});
