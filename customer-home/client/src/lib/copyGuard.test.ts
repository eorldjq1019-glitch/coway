import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { copyGuard, FORBIDDEN_COPY_PATTERNS } from "./copyGuard";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

describe("M29: copyGuard 카피 무결성 및 8개 로케일 전수 검증 (copyGuard.test.ts)", () => {
  it("1. 금지 과장 카피 감지 시 위반 목록 반환", () => {
    const text = "지금 가입하면 등록비 전액 면제 혜택과 캐시백 및 스트레스 0% 보장!";
    const violations = copyGuard(text);
    expect(violations.length).toBeGreaterThanOrEqual(3);
    expect(violations.some((v) => v.matched.includes("전액"))).toBe(true);
    expect(violations.some((v) => v.matched.includes("캐시백"))).toBe(true);
    expect(violations.some((v) => v.matched.includes("0%"))).toBe(true);
  });

  it("2. 정상 문구 및 10% 등 정상 수치는 통과", () => {
    const text = "결합 시 10% 추가 할인이 적용되며, 제휴카드 전월 실적에 따라 청구할인됩니다.";
    const violations = copyGuard(text);
    expect(violations).toHaveLength(0);
  });

  it("3. 8개 로케일 파일(ja.json, ko.json 등)의 careMode 및 쇼룸 접두어 키 전수 검증", () => {
    const localeFiles = ["ko.json", "en.json", "ja.json", "zh.json", "vi.json", "th.json", "ms.json", "id.json"];
    const targetPrefixes = [
      "showroom.",
      "housing.",
      "budget.",
      "quiz.",
      "catalog.",
      "careMode.",
      "installCheck.",
      "entry.",
      "selfQuote.",
      "howItWorks.",
    ];

    const violationsFound: Array<{ file: string; key: string; val: string; pattern: string }> = [];

    for (const fileName of localeFiles) {
      const filePath = path.resolve(__dirname, `../locales/${fileName}`);
      const dict = JSON.parse(fs.readFileSync(filePath, "utf8"));

      for (const [key, val] of Object.entries(dict)) {
        if (typeof val === "string" && targetPrefixes.some((p) => key.startsWith(p))) {
          for (const pattern of FORBIDDEN_COPY_PATTERNS) {
            pattern.lastIndex = 0;
            if (pattern.test(val)) {
              violationsFound.push({ file: fileName, key, val, pattern: pattern.source });
            }
          }
        }
      }
    }

    expect(violationsFound, `8개 로케일 과장 카피 위반 발견: ${JSON.stringify(violationsFound, null, 2)}`).toHaveLength(0);
  });

  it("4. ko.json 정직한 카피 3건 값 엄격 단언", () => {
    const koPath = path.resolve(__dirname, "../locales/ko.json");
    const koDict = JSON.parse(fs.readFileSync(koPath, "utf8"));

    expect(koDict["careMode.visitPeriod"]).toBe("방문관리 4개월 주기");
    expect(koDict["careMode.visitDesc"]).toBe("코웨이 방문관리 시 필터 교체와 내부 관리를 받습니다");
    expect(koDict["installCheck.perfect"]).toBe("설치 가능합니다");
  });
});
