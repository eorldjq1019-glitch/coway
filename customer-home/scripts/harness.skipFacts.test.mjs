import { describe, it, expect } from "vitest";
import {
  FACTS_GATE_NAMES,
  applySkipFactsGate,
  filterFactsGates,
} from "./harness/skipFacts.mjs";

describe("HARNESS_SKIP_FACTS 모드 검증", () => {
  const EXPECTED_FACTS_GATES = [
    "관리자 QA 실주행 게이트 (check-admin-qa)",
    "고객 사이트 화면 품질 (check-public-ux)",
    "파트너스 사이트 화면 품질 (check-partners-ux)",
    "팀장·상담원 화면 품질 (check-role-ux)",
    "관리자 운영 실주행 게이트 (check-admin-live)",
    "화면별 Firestore 읽기 예산 (reads-budget)",
  ];

  it("FACTS_GATE_NAMES 가 정확히 6개 레인 결과 게이트만 포함함", () => {
    expect(FACTS_GATE_NAMES).toHaveLength(6);
    expect([...FACTS_GATE_NAMES].sort()).toEqual([...EXPECTED_FACTS_GATES].sort());
  });

  it("HARNESS_SKIP_FACTS=1 일 때 6개 게이트는 SKIP(레인 결과 — 배포 전 별도)으로 판정됨", () => {
    for (const name of EXPECTED_FACTS_GATES) {
      const rawGate = { name, pass: false, error: "결과 파일 없음" };
      const result = applySkipFactsGate(rawGate, true);
      expect(result.pass).toBe(true);
      expect(result.skipped).toBe(true);
      expect(result.skipReason).toBe("레인 결과 — 배포 전 별도");
    }
  });

  it("HARNESS_SKIP_FACTS=1 이어도 레인 결과 6개 외의 일반 게이트는 건너뛰지 않음", () => {
    const normalGates = [
      { name: "TypeScript 엄격 컴파일 (tsc --noEmit)", pass: false, error: "tsc error" },
      { name: "단위 및 통합 테스트 전건 통과 (vitest run)", pass: false, error: "vitest error" },
      { name: "200줄 룰 래칫 검사", pass: false, error: "line limit exceeded" },
      { name: "관리자 글자색 토큰 검사", pass: false, error: "color token error" },
      { name: "컬렉션 분류 일치", pass: false, error: "classify error" },
    ];

    for (const gate of normalGates) {
      const result = applySkipFactsGate(gate, true);
      expect(result.pass).toBe(false);
      expect(result.skipped).toBeUndefined();
      expect(result.error).toBe(gate.error);
    }
  });

  it("HARNESS_SKIP_FACTS 미설정(false) 시 6개 게이트도 건너뛰지 않고 원래 상태 유지", () => {
    for (const name of EXPECTED_FACTS_GATES) {
      const rawGate = { name, pass: false, error: "결과 파일 없음" };
      const result = applySkipFactsGate(rawGate, false);
      expect(result.pass).toBe(false);
      expect(result.skipped).toBeUndefined();
      expect(result.error).toBe("결과 파일 없음");
    }
  });

  it("filterFactsGates 가 6개 게이트만 건너뛰고 다른 게이트는 건너뛰지 않음", () => {
    const mixed = [
      { name: "TypeScript 엄격 컴파일 (tsc --noEmit)", pass: false, error: "tsc err" },
      { name: "관리자 QA 실주행 게이트 (check-admin-qa)", pass: false, error: "qa err" },
      { name: "화면별 Firestore 읽기 예산 (reads-budget)", pass: false, error: "budget err" },
      { name: "의존성 보안 감사 (npm audit high 0건)", pass: true },
    ];

    const results = filterFactsGates(mixed, true);
    expect(results[0].pass).toBe(false);
    expect(results[1].pass).toBe(true);
    expect(results[1].skipped).toBe(true);
    expect(results[2].pass).toBe(true);
    expect(results[2].skipped).toBe(true);
    expect(results[3].pass).toBe(true);
  });
});
