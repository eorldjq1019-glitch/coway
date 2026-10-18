import { describe, it, expect } from "vitest";
import { runSelftest, runGuardCheck, scanFileViolations } from "./fs-adapter-guard.mjs";

describe("SU2 - fs-adapter-guard", () => {
  it("guard selftest 6형태 우회 전부 차단", () => {
    const res = runSelftest();
    expect(res.pass).toBe(true);
    expect(res.results.as_any).toBe(true);
    expect(res.results.alias).toBe(true);
    expect(res.results.dynamic).toBe(true);
    expect(res.results.destructure).toBe(true);
    expect(res.results.reflect).toBe(true);
    expect(res.results.call_apply).toBe(true);
  });

  it("현재 코드베이스에서 단순 어댑터 우회 위반 0건", () => {
    const res = runGuardCheck();
    expect(res.pass).toBe(true);
    expect(res.violations).toHaveLength(0);
  });

  it("금지된 메서드 및 우회 패턴 개별 차단 검증", () => {
    const header = 'import { db } from "./server/_core/fsdocs";\n';

    // 1. FieldValue 구조분해
    const code1 = `${header}const { FieldValue } = db;\n`;
    const v1 = scanFileViolations("test1.ts", code1);
    expect(v1.length).toBeGreaterThan(0);
    expect(v1.some((x) => x.type === "destructuring" && x.detail === "FieldValue")).toBe(true);

    // 2. Reflect.get 으로 startAfter 호출
    const code2 = `${header}Reflect.get(db, "startAfter");\n`;
    const v2 = scanFileViolations("test2.ts", code2);
    expect(v2.length).toBeGreaterThan(0);
    expect(v2.some((x) => x.type === "reflect_get" && x.detail === "startAfter")).toBe(true);

    // 3. 비리터럴 동적 접근
    const code3 = `${header}const key = "create"; db[key]();\n`;
    const v3 = scanFileViolations("test3.ts", code3);
    expect(v3.length).toBeGreaterThan(0);
    expect(v3.some((x) => x.type === "dynamic_access")).toBe(true);

    // 4. fsdocs import가 없는 일반 파일은 검사 제외
    const regularCode = `const x = { create() {}, count() {} }; x.create();\n`;
    const v4 = scanFileViolations("regular.ts", regularCode);
    expect(v4).toHaveLength(0);
  });
});
