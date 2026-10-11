import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { checkAdminColorTokens } from "./check-admin-color-tokens.mjs";

describe("check-admin-color-tokens 게이트 검사 단위 테스트", () => {
  it("위반 예시(soft 글자색, 하드코딩 #fff, 고정 bg 버튼)가 있으면 fail", () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "color-tokens-test-fail-"));
    const clientDir = path.join(tmpDir, "client", "src");
    const adminCompDir = path.join(clientDir, "components", "admin");
    const uiDir = path.join(clientDir, "components", "ui");
    const pagesDir = path.join(clientDir, "pages");

    fs.mkdirSync(adminCompDir, { recursive: true });
    fs.mkdirSync(uiDir, { recursive: true });
    fs.mkdirSync(pagesDir, { recursive: true });

    // 위반 파일 1: soft 토큰을 color에 사용
    fs.writeFileSync(
      path.join(adminCompDir, "TestComp.tsx"),
      `export function TestComp() { return <p style={{ color: "var(--admin-success-soft)" }}>안내</p>; }`
    );

    // 위반 파일 2: 하드코딩된 #fff 글자색
    fs.writeFileSync(
      path.join(pagesDir, "AdminTestPage.tsx"),
      `export function AdminTestPage() { return <span style={{ color: "#fff" }}>텍스트</span>; }`
    );

    // 위반 파일 3: button.tsx 고정 배경
    fs.writeFileSync(
      path.join(uiDir, "button.tsx"),
      `const buttonVariants = cva("", { variants: { variant: { default: "bg-[#a5561e] text-white", outline: "border border-[#d6c7b8] bg-white" } } });`
    );

    // 위반 파일 4: 채움용 색을 글자색에 사용 (rule ④)
    fs.writeFileSync(
      path.join(adminCompDir, "FillColorTextComp.tsx"),
      `export function FillColorTextComp() { return <p style={{ color: "var(--admin-accent)" }}>채움색글자</p>; }`
    );

    const result = checkAdminColorTokens(tmpDir);
    expect(result.pass).toBe(false);
    expect(result.count).toBeGreaterThanOrEqual(4);

    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("정상 예시(올바른 admin 토큰, var() fallback 적용된 button.tsx)는 pass", () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "color-tokens-test-pass-"));
    const clientDir = path.join(tmpDir, "client", "src");
    const adminCompDir = path.join(clientDir, "components", "admin");
    const uiDir = path.join(clientDir, "components", "ui");
    const pagesDir = path.join(clientDir, "pages");

    fs.mkdirSync(adminCompDir, { recursive: true });
    fs.mkdirSync(uiDir, { recursive: true });
    fs.mkdirSync(pagesDir, { recursive: true });

    // 정상 파일 1: 올바른 text 토큰 사용
    fs.writeFileSync(
      path.join(adminCompDir, "TestComp.tsx"),
      `export function TestComp() { return <p style={{ color: "var(--admin-text-muted)", borderColor: "var(--admin-success-soft)" }}>안내</p>; }`
    );

    // 정상 파일 2: var(--admin-text-main) 사용
    fs.writeFileSync(
      path.join(pagesDir, "AdminTestPage.tsx"),
      `export function AdminTestPage() { return <span style={{ color: "var(--admin-text-main)" }}>텍스트</span>; }`
    );

    // 정상 파일 3: button.tsx var() fallback 사용
    fs.writeFileSync(
      path.join(uiDir, "button.tsx"),
      `const buttonVariants = cva("", { variants: { variant: { default: "bg-[color:var(--btn-default-bg,#a5561e)] text-white", outline: "border border-[color:var(--btn-outline-border,#d6c7b8)] bg-[color:var(--btn-outline-bg,#ffffff)]" } } });`
    );

    // 정상 파일 4: 글자용 토큰 사용 (var(--admin-accent-text))
    fs.writeFileSync(
      path.join(adminCompDir, "NormalTextComp.tsx"),
      `export function NormalTextComp() { return <p style={{ color: "var(--admin-accent-text)", backgroundColor: "var(--admin-accent)" }}>정상</p>; }`
    );

    const result = checkAdminColorTokens(tmpDir);
    expect(result.pass).toBe(true);
    expect(result.count).toBe(0);

    fs.rmSync(tmpDir, { recursive: true, force: true });
  });
});
