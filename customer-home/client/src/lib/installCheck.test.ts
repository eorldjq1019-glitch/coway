import { describe, expect, it } from "vitest";
import { evaluateInstallCheck, DEFAULT_INSTALL_RULES } from "./installCheck";

describe("M24: 설치 가능 사전 진단 규칙 검증 (installCheck.test.ts)", () => {
  it("1. 규칙 표 적용: 정수기 모든 필수 조건을 충족하면 ok 상태를 반환한다", () => {
    const answers = {
      waterLine: true,
      outletNearby: true,
      widthCm: 25,
    };

    const result = evaluateInstallCheck("정수기", answers);
    expect(result.status).toBe("ok");
    expect(result.notes[0]).toContain("적합");
    expect(result.answeredCount).toBe(3);
  });

  it("2. 사전 조치 필요: 콘센트가 없거나 설치 폭이 좁으면 needs 상태와 경고 안내를 반환한다", () => {
    const answers = {
      waterLine: true,
      outletNearby: false, // 콘센트 멀음
      widthCm: 15, // 18cm 미만
    };

    const result = evaluateInstallCheck("정수기", answers);
    expect(result.status).toBe("needs");
    expect(result.notes.length).toBe(2);
    expect(result.notes[0]).toContain("멀티탭");
    expect(result.notes[1]).toContain("초슬림");
  });

  it("3. 미응답 항목 존재: 필수 질문에 답변하지 않은 경우 unknown 상태를 반환한다", () => {
    const emptyAnswers = {};
    const resultEmpty = evaluateInstallCheck("정수기", emptyAnswers);
    expect(resultEmpty.status).toBe("unknown");
    expect(resultEmpty.answeredCount).toBe(0);

    const partialAnswers = { waterLine: true };
    const resultPartial = evaluateInstallCheck("정수기", partialAnswers);
    expect(resultPartial.status).toBe("unknown");
    expect(resultPartial.answeredCount).toBe(1);
  });

  it("4. 타 카테고리 검증: 비데 욕실 콘센트 및 밸브 검사 규칙이 정확히 적용된다", () => {
    const bidetOk = evaluateInstallCheck("비데", {
      bathroomOutlet: true,
      waterValve: true,
    });
    expect(bidetOk.status).toBe("ok");

    const bidetNoOutlet = evaluateInstallCheck("비데", {
      bathroomOutlet: false,
      waterValve: true,
    });
    expect(bidetNoOutlet.status).toBe("needs");
    expect(bidetNoOutlet.notes[0]).toContain("누전차단");
  });
});
