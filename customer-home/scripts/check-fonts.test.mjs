import { test, expect, describe } from "vitest";
import { verifyFonts, checkFontsGate } from "./check-fonts.mjs";

describe("check-fonts 자체시험 12건", () => {
  test("1. font-family: '없는폰트', serif 인데 @font-face 없음 검출", () => {
    const res = verifyFonts({
      html: "<html><body><h1>테스트</h1></body></html>",
      css: `@font-face { font-family: 'Pretendard'; src: url('/fonts/Pretendard-Regular.woff2'); } h1 { font-family: "없는폰트", serif; }`,
      fontFiles: ["/fonts/Pretendard-Regular.woff2"],
      licenseFiles: ["OFL-Pretendard.txt"],
    });
    expect(res.pass).toBe(false);
    expect(res.errors.some((e) => e.includes("없는폰트"))).toBe(true);
  });

  test("2. src: url('/fonts/없는파일.woff2') 부재 검출", () => {
    const res = verifyFonts({
      html: "<html><body></body></html>",
      css: `@font-face { font-family: 'CustomFont'; src: url('/fonts/없는파일.woff2'); }`,
      fontFiles: ["/fonts/other.woff2"],
      licenseFiles: ["OFL.txt"],
    });
    expect(res.pass).toBe(false);
    expect(res.errors.some((e) => e.includes("없는파일.woff2"))).toBe(true);
  });

  test("3. <link href='https://fonts.googleapis.com/...'> 외부 폰트 URL 검출", () => {
    const res = verifyFonts({
      html: `<link href="https://fonts.googleapis.com/css2?family=Roboto" rel="stylesheet">`,
      css: `@font-face { font-family: 'Pretendard'; src: url('/fonts/Pretendard-Regular.woff2'); }`,
      fontFiles: ["/fonts/Pretendard-Regular.woff2"],
      licenseFiles: ["OFL-Pretendard.txt"],
    });
    expect(res.pass).toBe(false);
    expect(res.errors.some((e) => e.includes("외부 폰트 URL"))).toBe(true);
  });

  test("4. 정상 케이스 (선언, 파일, 라이선스 모두 일치 시 통과)", () => {
    const res = verifyFonts({
      html: `<link rel="preload" href="/fonts/gowun-batang-korean-700-normal.woff2" as="font" type="font/woff2" crossorigin />`,
      css: `@font-face { font-family: 'Gowun Batang'; src: url('/fonts/gowun-batang-korean-700-normal.woff2'); } h1 { font-family: "Gowun Batang", serif; }`,
      fontFiles: ["/fonts/gowun-batang-korean-700-normal.woff2"],
      licenseFiles: ["OFL-GowunBatang.txt"],
    });
    expect(res.pass).toBe(true);
    expect(res.errors).toHaveLength(0);
    expect(res.fontFaceCount).toBe(1);
    expect(res.fontFileCount).toBe(1);
    expect(res.licenseFileCount).toBe(1);
  });

  test("5. 검사 대상 0개 검출 (선언 또는 파일 0개 시 FAIL)", () => {
    const res = verifyFonts({
      html: "<html><body></body></html>",
      css: "body { color: red; }",
      fontFiles: [],
      licenseFiles: [],
    });
    expect(res.pass).toBe(false);
    expect(res.errors.some((e) => e.includes("검사 대상 누락"))).toBe(true);
  });

  test("6. font-family: serif 만 있는 제네릭 폴백 통과 (오탐 방지)", () => {
    const res = verifyFonts({
      html: "<html><body></body></html>",
      css: `
        @font-face {
          font-family: 'Pretendard';
          src: url('/fonts/Pretendard-Regular.woff2');
        }
        body { font-family: serif; }
        code { font-family: monospace; }
        p { font-family: sans-serif; }
      `,
      fontFiles: ["/fonts/Pretendard-Regular.woff2"],
      licenseFiles: ["OFL-Pretendard.txt"],
    });
    expect(res.pass).toBe(true);
    expect(res.errors).toHaveLength(0);
  });

  test("7. index-*.css 는 깨끗한데 다른 청크(Home-xxx.css)에 미선언 서체가 있음 검출", async () => {
    const undeclaredFont = ["Noto", "Serif", "KR"].join(" ");
    const res = await checkFontsGate("/test-virtual", {
      virtualFiles: {
        "dist/public/assets/index-abc.css": `
          @font-face {
            font-family: 'Gowun Batang';
            src: url('/fonts/gowun-batang-korean-700-normal.woff2');
          }
          body { font-family: "Gowun Batang", serif; }
        `,
        "dist/public/assets/Home-D0w3j6Oj.css": `
          .kakao-preview-card b { font-family: "${undeclaredFont}", serif; }
        `,
        "client/public/fonts/gowun-batang-korean-700-normal.woff2": "",
        "client/public/fonts/OFL-GowunBatang.txt": "",
      },
    });
    expect(res.pass).toBe(false);
    expect(res.error).toContain(`선언되지 않은 font-family 검출: '${undeclaredFont}'`);
  });

  test("8. 소스 client/src/pages/**.css 에 미선언 서체가 있음 검출", async () => {
    const undeclaredFont = ["Noto", "Serif", "KR"].join(" ");
    const res = await checkFontsGate("/test-virtual", {
      virtualFiles: {
        "dist/public/assets/index-abc.css": `
          @font-face {
            font-family: 'Gowun Batang';
            src: url('/fonts/gowun-batang-korean-700-normal.woff2');
          }
          body { font-family: "Gowun Batang", serif; }
        `,
        "client/src/pages/HomeUx.css": `
          .kakao-preview-card b { font-family: "${undeclaredFont}", serif; }
        `,
        "client/public/fonts/gowun-batang-korean-700-normal.woff2": "",
        "client/public/fonts/OFL-GowunBatang.txt": "",
      },
    });
    expect(res.pass).toBe(false);
    expect(res.error).toContain(`선언되지 않은 font-family 검출: '${undeclaredFont}'`);
  });

  test("9. CSS 파일이 27개일 때 27개를 모두 읽었는지 개수 확인", async () => {
    const virtualFiles = {
      "client/public/fonts/gowun-batang-korean-700-normal.woff2": "",
      "client/public/fonts/OFL-GowunBatang.txt": "",
    };
    for (let i = 0; i < 27; i++) {
      virtualFiles[`dist/public/assets/chunk-${i}.css`] = i === 0 ? `
        @font-face {
          font-family: 'Gowun Batang';
          src: url('/fonts/gowun-batang-korean-700-normal.woff2');
        }
        body { font-family: "Gowun Batang", serif; }
      ` : `div { color: red; }`;
    }
    const res = await checkFontsGate("/test-virtual", { virtualFiles });
    expect(res.pass).toBe(true);
    expect(res.cssCount).toBe(27);
    expect(res.message).toContain("CSS 27개");
  });

  test("10. 소스 mtime > 빌드물 mtime -> FAIL(낡은 빌드물)", async () => {
    const res = await checkFontsGate("/test-virtual", {
      virtualFiles: {
        "client/src/pages/Home.css": `body { font-family: "Gowun Batang", serif; }`,
        "dist/public/assets/Home.css": `body { font-family: "Gowun Batang", serif; }`,
        "client/public/fonts/gowun-batang-korean-700-normal.woff2": "",
        "client/public/fonts/OFL-GowunBatang.txt": "",
      },
      sourceMtime: 2000,
      distMtime: 1000,
    });
    expect(res.pass).toBe(false);
    expect(res.error).toContain("빌드물이 소스보다 오래됐습니다");
  });

  test("11. 빌드물 mtime > 소스 mtime -> 통과", async () => {
    const res = await checkFontsGate("/test-virtual", {
      virtualFiles: {
        "client/src/pages/Home.css": `@font-face { font-family: 'Gowun Batang'; src: url('/fonts/gowun-batang-korean-700-normal.woff2'); } body { font-family: "Gowun Batang", serif; }`,
        "dist/public/assets/Home.css": `@font-face { font-family: 'Gowun Batang'; src: url('/fonts/gowun-batang-korean-700-normal.woff2'); } body { font-family: "Gowun Batang", serif; }`,
        "client/public/fonts/gowun-batang-korean-700-normal.woff2": "",
        "client/public/fonts/OFL-GowunBatang.txt": "",
      },
      sourceMtime: 1000,
      distMtime: 2000,
    });
    expect(res.pass).toBe(true);
  });

  test("12. dist/public/assets 없음 + 소스에 미선언 서체 -> 검출(건너뛰기 아님)", async () => {
    const undeclaredFont = ["Noto", "Serif", "KR"].join(" ");
    const res = await checkFontsGate("/test-virtual", {
      virtualFiles: {
        "client/src/pages/Home.css": `@font-face { font-family: 'Gowun Batang'; src: url('/fonts/gowun-batang-korean-700-normal.woff2'); } body { font-family: "${undeclaredFont}", serif; }`,
        "client/public/fonts/gowun-batang-korean-700-normal.woff2": "",
        "client/public/fonts/OFL-GowunBatang.txt": "",
      },
    });
    expect(res.pass).toBe(false);
    expect(res.error).toContain(`선언되지 않은 font-family 검출: '${undeclaredFont}'`);
  });
});
