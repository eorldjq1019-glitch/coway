import { describe, it, expect, beforeEach, afterEach } from "vitest";
import fs from "fs";
import path from "path";
import os from "os";
import { checkProjectPinned, name } from "./project-pinned.gate.mjs";

describe("project-pinned.gate", () => {
  let tmpDir;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "pp-test-"));
    fs.mkdirSync(path.join(tmpDir, "scripts", "ds"), { recursive: true });
  });

  afterEach(() => {
    if (tmpDir && fs.existsSync(tmpDir)) {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("게이트 이름 확인", () => {
    expect(name).toBe("ds-project-pinned (프로젝트 ID 고정)");
  });

  it("coway-2026 단독 사용 시 PASS", async () => {
    fs.writeFileSync(
      path.join(tmpDir, "scripts", "ds", "ok.mjs"),
      `export const DS_PROD_PROJECT_ID = "coway-2026";`
    );
    const res = await checkProjectPinned(tmpDir);
    expect(res.pass).toBe(true);
  });

  it("다른 프로젝트 ID 및 알려진 금지 ID 포함 시 FAIL", async () => {
    fs.writeFileSync(
      path.join(tmpDir, "scripts", "ds", "bad.mjs"),
      `const p = "coway-8b64e";`
    );
    const res = await checkProjectPinned(tmpDir);
    expect(res.pass).toBe(false);
    expect(res.error).toMatch(/coway-8b64e/);
  });

  it("coway-2026-staging 접미어 변형 및 환경변수/토큰/주석 속 문자열 FAIL", async () => {
    fs.writeFileSync(
      path.join(tmpDir, "scripts", "ds", "staging.mjs"),
      `// 주석 속: FIREBASE_PROJECT_ID = "coway-2026-staging"`
    );
    const res = await checkProjectPinned(tmpDir);
    expect(res.pass).toBe(false);
    expect(res.error).toMatch(/coway-2026-staging|FIREBASE_PROJECT_ID/);
  });

  it("argv --project 및 getOpt(--project) 파싱 시 FAIL", async () => {
    fs.writeFileSync(
      path.join(tmpDir, "scripts", "ds", "cli.mjs"),
      `const proj = getOpt("--project") || process.argv.includes("--project");`
    );
    const res = await checkProjectPinned(tmpDir);
    expect(res.pass).toBe(false);
    expect(res.error).toMatch(/--project/);
  });

  it("FS_PROJECT 토큰 사용 시 FAIL", async () => {
    fs.writeFileSync(
      path.join(tmpDir, "scripts", "ds", "tok.mjs"),
      `const x = FS_PROJECT;`
    );
    const res = await checkProjectPinned(tmpDir);
    expect(res.pass).toBe(false);
    expect(res.error).toMatch(/FS_PROJECT/);
  });

  it("시험 파일(*.test.mjs)은 검사 제외", async () => {
    fs.writeFileSync(
      path.join(tmpDir, "scripts", "ds", "dummy.test.mjs"),
      `const bad = "coway-8b64e"; const p = "--project";`
    );
    const res = await checkProjectPinned(tmpDir);
    expect(res.pass).toBe(true);
  });

  it("(a) 임시 루트의 scripts/ds/lib/project.mjs 에 FIREBASE_PROJECT_ID 포함 시 PASS", async () => {
    fs.mkdirSync(path.join(tmpDir, "scripts", "ds", "lib"), { recursive: true });
    fs.writeFileSync(
      path.join(tmpDir, "scripts", "ds", "lib", "project.mjs"),
      `export const x = ["FIREBASE_PROJECT_ID", "GCLOUD_PROJECT"];`
    );
    const res = await checkProjectPinned(tmpDir);
    expect(res.pass).toBe(true);
    expect(res.violations).toEqual([]);
  });

  it("(b) scripts/ds/lane/x.mjs 에 금지 이름 포함 시 위반 1건", async () => {
    fs.mkdirSync(path.join(tmpDir, "scripts", "ds", "lane"), { recursive: true });
    fs.writeFileSync(
      path.join(tmpDir, "scripts", "ds", "lane", "x.mjs"),
      `const a = process.env.FIREBASE_PROJECT_ID;`
    );
    const res = await checkProjectPinned(tmpDir);
    expect(res.pass).toBe(false);
    expect(res.violations.length).toBe(1);
    expect(res.violations[0]).toContain("FIREBASE_PROJECT_ID");
  });

  it("(c) projectX.mjs 및 sub/project.mjs 는 금지 이름 허용 대상이 아님", async () => {
    fs.mkdirSync(path.join(tmpDir, "scripts", "ds", "lib", "sub"), { recursive: true });
    fs.writeFileSync(
      path.join(tmpDir, "scripts", "ds", "lib", "projectX.mjs"),
      `const a = "FIREBASE_PROJECT_ID";`
    );
    fs.writeFileSync(
      path.join(tmpDir, "scripts", "ds", "lib", "sub", "project.mjs"),
      `const b = "FIREBASE_PROJECT_ID";`
    );
    const res = await checkProjectPinned(tmpDir);
    expect(res.pass).toBe(false);
    expect(res.violations.length).toBe(2);
  });

  it("(d) lib/project.mjs 라도 1·3·5번 규칙 위반 시 FAIL", async () => {
    fs.mkdirSync(path.join(tmpDir, "scripts", "ds", "lib"), { recursive: true });
    fs.writeFileSync(
      path.join(tmpDir, "scripts", "ds", "lib", "project.mjs"),
      `
      const badId = "coway-8b64e";
      const staging = "coway-2026-staging";
      const otherProj = { projectId: "other" };
      `
    );
    const res = await checkProjectPinned(tmpDir);
    expect(res.pass).toBe(false);
    expect(res.violations.length).toBeGreaterThanOrEqual(3);
  });

  it("실제 저장소 scripts/ds/** 검증 PASS", async () => {
    const baseDir = path.resolve(__dirname, "..", "..", "..");
    const res = await checkProjectPinned(baseDir);
    expect(res.pass).toBe(true);
  });
});
