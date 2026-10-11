import { describe, it, expect } from "vitest";
import {
  isTimeOnly,
  isSuspiciousEnglish,
  summarizeUxSweep,
  EXTRA,
} from "./ux-sweep.mjs";

describe("ux-sweep pure logic", () => {
  describe("isTimeOnly (날짜 없는 시각 정규식)", () => {
    it('"오후 6:34" 걸림', () => {
      expect(isTimeOnly("오후 6:34")).toBe(true);
    });

    it('"오전 09:15" 걸림', () => {
      expect(isTimeOnly("오전 09:15")).toBe(true);
    });

    it('"18:34" 걸림', () => {
      expect(isTimeOnly("18:34")).toBe(true);
    });

    it('"오늘 18:34" 안 걸림', () => {
      expect(isTimeOnly("오늘 18:34")).toBe(false);
    });

    it('"10월 9일 11:52" 안 걸림', () => {
      expect(isTimeOnly("10월 9일 11:52")).toBe(false);
    });

    it('"어제 09:13" 안 걸림', () => {
      expect(isTimeOnly("어제 09:13")).toBe(false);
    });
  });

  describe("isSuspiciousEnglish (영어 문구 및 예외 접두)", () => {
    it('"INSUFFICIENT PERMISSIONS" 걸림', () => {
      expect(isSuspiciousEnglish("INSUFFICIENT PERMISSIONS")).toBe(true);
    });

    it('"System error occurred" 걸림', () => {
      expect(isSuspiciousEnglish("System error occurred")).toBe(true);
    });

    it('"CSV 다운로드" 안 걸림', () => {
      expect(isSuspiciousEnglish("CSV 다운로드")).toBe(false);
    });

    it('"Coway rental service" 안 걸림 (Coway 접두)', () => {
      expect(isSuspiciousEnglish("Coway rental service")).toBe(false);
    });

    it('"COWAY master portal" 안 걸림 (COWAY 접두)', () => {
      expect(isSuspiciousEnglish("COWAY master portal")).toBe(false);
    });

    it('"API key not found" 안 걸림 (API 접두)', () => {
      expect(isSuspiciousEnglish("API key not found")).toBe(false);
    });

    it('"짧은 English" 안 걸림 (11자 미만 영어)', () => {
      expect(isSuspiciousEnglish("Save")).toBe(false);
    });
  });

  describe("summarizeUxSweep (결과 집계 함수)", () => {
    it("0건 정상 결과 집계", () => {
      const mockRaw = {
        "pc:light:/": { contrast: 0, low: [], clip: [], timeOnly: [], eng: [], consoleErrors: [] },
        "pc:green:/": { contrast: 0, low: [], clip: [], timeOnly: [], eng: [], consoleErrors: [] },
      };
      const res = summarizeUxSweep(mockRaw);
      expect(res.total).toBe(2);
      expect(res.contrast).toBe(0);
      expect(res.clip).toBe(0);
      expect(res.consoleErrors).toBe(0);
      expect(res.timeOnly).toBe(0);
      expect(res.english).toBe(0);
      expect(res.navFail).toBe(0);
      expect(res.items).toHaveLength(0);
    });

    it("이슈 발생 항목 집계", () => {
      const mockRaw = {
        "pc:dark:/products": {
          contrast: 2,
          low: [{ ratio: 2.5, t: "제목" }],
          clip: ["div.clipped right=1350"],
          timeOnly: ["오후 6:34"],
          eng: ["INSUFFICIENT PERMISSIONS"],
          consoleErrors: ["TypeError: cannot read property"],
        },
        "m375:light:/fail": {
          error: "이동 실패",
        },
      };
      const res = summarizeUxSweep(mockRaw);
      expect(res.total).toBe(2);
      expect(res.contrast).toBe(2);
      expect(res.clip).toBe(1);
      expect(res.timeOnly).toBe(1);
      expect(res.english).toBe(1);
      expect(res.consoleErrors).toBe(1);
      expect(res.navFail).toBe(1);
      expect(res.items).toHaveLength(2);
      expect(res.items[0].key).toBe("pc:dark:/products");
      expect(res.items[1].key).toBe("m375:light:/fail");
    });
  });

  describe("EXTRA browser script - data-user-content exception", () => {
    it("data-user-content 안의 영어는 제외, 밖은 걸림", () => {
      // Simulate DOM matching EXTRA logic
      const simulateExtraScan = (elements) => {
        const eng = [];
        for (const el of elements) {
          const isUserContent = Boolean(el.closest && el.closest("[data-user-content]"));
          const own = el.textContent.trim();
          if (!isUserContent && /^[A-Za-z][A-Za-z ,.'!?-]{11,}$/.test(own) && !/^(Coway|COWAY|LIVE|SMS|LMS|API|ICS|CSV|PDF|URL|OTP|ID)/.test(own)) {
            eng.push(own.slice(0, 40));
          }
        }
        return eng;
      };

      const userContentParent = { closest: (sel) => sel === "[data-user-content]" };
      const normalParent = { closest: () => null };

      const elInside = { textContent: "qa-bulk-tag-test", closest: userContentParent.closest };
      const elOutside = { textContent: "untranslated English content", closest: normalParent.closest };

      const result = simulateExtraScan([elInside, elOutside]);
      expect(result).not.toContain("qa-bulk-tag-test");
      expect(result).toContain("untranslated English content");
      expect(EXTRA).toContain("data-user-content");
    });
  });
});
