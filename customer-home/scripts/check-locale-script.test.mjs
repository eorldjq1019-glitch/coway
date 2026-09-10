import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { checkLocaleScriptGate } from "./check-locale-script.mjs";

function withTempLocales(files, fn) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "check-locale-test-"));
  try {
    for (const [filename, content] of Object.entries(files)) {
      const filePath = path.join(tmpDir, filename);
      fs.writeFileSync(filePath, content, "utf8");
    }
    return fn(tmpDir);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

describe("로케일 문자셋 검사 (check-locale-script) 12대 테스트", () => {
  it("1. ja 값에 한글(카오) -> FAIL", () => {
    withTempLocales({ "ja.json": JSON.stringify({ "kakao.label": "カ카오チャンネル" }) }, (localesDir) => {
      const res = checkLocaleScriptGate(undefined, { localesDir });
      expect(res.pass).toBe(false);
      expect(res.error).toContain("한글");
      expect(res.error).toContain("kakao.label");
    });
  });

  it("2. vi 값에 또는 -> FAIL", () => {
    withTempLocales({ "vi.json": JSON.stringify({ "notFound.desc": "Trang bạn yêu cầu 또는 bị xóa" }) }, (localesDir) => {
      const res = checkLocaleScriptGate(undefined, { localesDir });
      expect(res.pass).toBe(false);
      expect(res.error).toContain("한글");
      expect(res.error).toContain("notFound.desc");
    });
  });

  it("3. ko 값의 한글 -> PASS", () => {
    withTempLocales({ "ko.json": JSON.stringify({ "hello": "안녕하세요" }) }, (localesDir) => {
      const res = checkLocaleScriptGate(undefined, { localesDir });
      expect(res.pass).toBe(true);
    });
  });

  it("4. zh 값에 가나(カナ) -> FAIL", () => {
    withTempLocales({ "zh.json": JSON.stringify({ "title": "カナ" }) }, (localesDir) => {
      const res = checkLocaleScriptGate(undefined, { localesDir });
      expect(res.pass).toBe(false);
      expect(res.error).toContain("가나");
      expect(res.error).toContain("title");
    });
  });

  it("5. ja 값의 가나 -> PASS", () => {
    withTempLocales({ "ja.json": JSON.stringify({ "title": "こんにちは、カナ" }) }, (localesDir) => {
      const res = checkLocaleScriptGate(undefined, { localesDir });
      expect(res.pass).toBe(true);
    });
  });

  it("6. en 값에 태국문자 -> FAIL", () => {
    withTempLocales({ "en.json": JSON.stringify({ "greeting": "สวัสดี" }) }, (localesDir) => {
      const res = checkLocaleScriptGate(undefined, { localesDir });
      expect(res.pass).toBe(false);
      expect(res.error).toContain("태국문자");
    });
  });

  it("7. th 값의 태국문자 -> PASS", () => {
    withTempLocales({ "th.json": JSON.stringify({ "greeting": "สวัสดี" }) }, (localesDir) => {
      const res = checkLocaleScriptGate(undefined, { localesDir });
      expect(res.pass).toBe(true);
    });
  });

  it("8. ja 의 한자(検索)·라틴(@coway) -> PASS (오탐 방지)", () => {
    withTempLocales({ "ja.json": JSON.stringify({ "search": "検索用ID（例: @coway）" }) }, (localesDir) => {
      const res = checkLocaleScriptGate(undefined, { localesDir });
      expect(res.pass).toBe(true);
    });
  });

  it("9. ko·zh 값의 ・(U+30FB) -> PASS (문장부호 오탐 방지)", () => {
    withTempLocales(
      {
        "ko.json": JSON.stringify({ "punct": "항목・설명" }),
        "zh.json": JSON.stringify({ "punct": "项目・说明" }),
      },
      (localesDir) => {
        const res = checkLocaleScriptGate(undefined, { localesDir });
        expect(res.pass).toBe(true);
      }
    );
  });

  it("10. 한글 자모(ㄱ)가 en 값에 -> FAIL (완성형 외 자모 포착)", () => {
    withTempLocales({ "en.json": JSON.stringify({ "letter": "ㄱ" }) }, (localesDir) => {
      const res = checkLocaleScriptGate(undefined, { localesDir });
      expect(res.pass).toBe(false);
      expect(res.error).toContain("한글");
      expect(res.error).toContain("letter");
    });
  });

  it("11. BOM 붙은 JSON -> 검사 대상에 포함(건너뛰지 않음)", () => {
    withTempLocales({ "en.json": "\uFEFF" + JSON.stringify({ "bad": "한글테스트" }) }, (localesDir) => {
      const res = checkLocaleScriptGate(undefined, { localesDir });
      expect(res.pass).toBe(false);
      expect(res.error).toContain("한글");
    });
  });

  it("12. 로케일 파일 누락 / 깨진 JSON -> FAIL", () => {
    withTempLocales({}, (emptyDir) => {
      const resEmpty = checkLocaleScriptGate(undefined, { localesDir: emptyDir });
      expect(resEmpty.pass).toBe(false);
    });

    const resNonExistent = checkLocaleScriptGate(undefined, { localesDir: path.join(os.tmpdir(), "non-existent-dir-12345") });
    expect(resNonExistent.pass).toBe(false);

    withTempLocales({ "en.json": "{ broken json " }, (brokenDir) => {
      const resBroken = checkLocaleScriptGate(undefined, { localesDir: brokenDir });
      expect(resBroken.pass).toBe(false);
    });
  });
});
