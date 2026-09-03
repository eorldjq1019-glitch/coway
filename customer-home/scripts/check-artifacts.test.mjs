import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { runCheck } from "./check-artifacts.mjs";

function setupTempFixture() {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "artifacts-test-"));
  const batchesDir = path.join(tempDir, "_prod_batches");
  fs.mkdirSync(batchesDir, { recursive: true });

  const clientSrcDir = path.join(tempDir, "customer-home/client/src");
  const serverDir = path.join(tempDir, "customer-home/server");
  fs.mkdirSync(clientSrcDir, { recursive: true });
  fs.mkdirSync(serverDir, { recursive: true });

  return { tempDir, batchesDir, clientSrcDir, serverDir };
}

test("check-artifacts: 정상 케이스(files, grep, wired 모두 만족) PASS", () => {
  const { tempDir, batchesDir, clientSrcDir, serverDir } = setupTempFixture();

  const file1 = "customer-home/server/testModule.ts";
  const file2 = "customer-home/client/src/App.tsx";
  fs.writeFileSync(path.join(tempDir, file1), "export const MySymbol = 123;");
  fs.writeFileSync(path.join(tempDir, file2), "import { MySymbol } from '../server/testModule'; console.log(MySymbol);");

  const spec = {
    T_PASS: {
      files: [file1, file2],
      grep: [[file1, "MySymbol"]],
      wired: ["MySymbol"],
    },
  };
  const artifactsPath = path.join(batchesDir, "ARTIFACTS.json");
  fs.writeFileSync(artifactsPath, JSON.stringify(spec, null, 2));

  const result = runCheck("T_PASS", { repoRoot: tempDir, artifactsPath });
  assert.equal(result.exitCode, 0);
  assert.equal(result.errors.length, 0);

  fs.rmSync(tempDir, { recursive: true, force: true });
});

test("check-artifacts: files 누락 시 FAIL", () => {
  const { tempDir, batchesDir } = setupTempFixture();

  const spec = {
    T_FILE_FAIL: {
      files: ["customer-home/server/nonExistent.ts"],
      grep: [],
      wired: [],
    },
  };
  const artifactsPath = path.join(batchesDir, "ARTIFACTS.json");
  fs.writeFileSync(artifactsPath, JSON.stringify(spec, null, 2));

  const result = runCheck("T_FILE_FAIL", { repoRoot: tempDir, artifactsPath });
  assert.equal(result.exitCode, 1);
  assert.ok(result.errors.some((e) => e.includes("[FILES] Missing required file")));

  fs.rmSync(tempDir, { recursive: true, force: true });
});

test("check-artifacts: grep 정규식 불일치 시 FAIL", () => {
  const { tempDir, batchesDir } = setupTempFixture();

  const file1 = "customer-home/server/sample.ts";
  fs.writeFileSync(path.join(tempDir, file1), "const greeting = 'hello';");

  const spec = {
    T_GREP_FAIL: {
      files: [file1],
      grep: [[file1, "WORLD_CONST"]],
      wired: [],
    },
  };
  const artifactsPath = path.join(batchesDir, "ARTIFACTS.json");
  fs.writeFileSync(artifactsPath, JSON.stringify(spec, null, 2));

  const result = runCheck("T_GREP_FAIL", { repoRoot: tempDir, artifactsPath });
  assert.equal(result.exitCode, 1);
  assert.ok(result.errors.some((e) => e.includes("[GREP] Pattern /WORLD_CONST/ not found")));

  fs.rmSync(tempDir, { recursive: true, force: true });
});

test("check-artifacts: wired 심볼 미사용(정의 파일 및 테스트 파일에만 존재) 시 FAIL", () => {
  const { tempDir, batchesDir } = setupTempFixture();

  const file1 = "customer-home/server/deadSymbol.ts";
  const testFile = "customer-home/server/deadSymbol.test.ts";
  fs.writeFileSync(path.join(tempDir, file1), "export const DeadComponent = () => null;");
  fs.writeFileSync(path.join(tempDir, testFile), "import { DeadComponent } from './deadSymbol';");

  const spec = {
    T_WIRED_FAIL: {
      files: [file1],
      grep: [[file1, "DeadComponent"]],
      wired: ["DeadComponent"],
    },
  };
  const artifactsPath = path.join(batchesDir, "ARTIFACTS.json");
  fs.writeFileSync(artifactsPath, JSON.stringify(spec, null, 2));

  const result = runCheck("T_WIRED_FAIL", { repoRoot: tempDir, artifactsPath });
  assert.equal(result.exitCode, 1);
  fs.rmSync(tempDir, { recursive: true, force: true });
});

test("check-artifacts: wired 객체 { symbol, trigger } 정상 통과", () => {
  const { tempDir, batchesDir } = setupTempFixture();

  const file1 = "customer-home/client/src/Modal.tsx";
  const file2 = "customer-home/client/src/App.tsx";
  fs.writeFileSync(path.join(tempDir, file1), "export const Modal = () => null;");
  fs.writeFileSync(path.join(tempDir, file2), "import { Modal } from './Modal'; setIsOpen(true);");

  const spec = {
    T_TRIGGER_PASS: {
      files: [file1, file2],
      grep: [],
      wired: [{ symbol: "Modal", trigger: "setIsOpen\\(true\\)" }],
    },
  };
  const artifactsPath = path.join(batchesDir, "ARTIFACTS.json");
  fs.writeFileSync(artifactsPath, JSON.stringify(spec, null, 2));

  const result = runCheck("T_TRIGGER_PASS", { repoRoot: tempDir, artifactsPath });
  assert.equal(result.exitCode, 0);
  assert.equal(result.errors.length, 0);

  fs.rmSync(tempDir, { recursive: true, force: true });
});

test("check-artifacts: wired 객체 { symbol, trigger } 트리거 부재 시 FAIL", () => {
  const { tempDir, batchesDir } = setupTempFixture();

  const file1 = "customer-home/client/src/Modal.tsx";
  const file2 = "customer-home/client/src/App.tsx";
  fs.writeFileSync(path.join(tempDir, file1), "export const Modal = () => null;");
  fs.writeFileSync(path.join(tempDir, file2), "import { Modal } from './Modal';");

  const spec = {
    T_TRIGGER_FAIL: {
      files: [file1, file2],
      grep: [],
      wired: [{ symbol: "Modal", trigger: "setIsOpen\\(true\\)" }],
    },
  };
  const artifactsPath = path.join(batchesDir, "ARTIFACTS.json");
  fs.writeFileSync(artifactsPath, JSON.stringify(spec, null, 2));

  const result = runCheck("T_TRIGGER_FAIL", { repoRoot: tempDir, artifactsPath });
  assert.equal(result.exitCode, 1);
  assert.ok(result.errors.some((e) => e.includes("[WIRED] Trigger pattern")));

  fs.rmSync(tempDir, { recursive: true, force: true });
});

test("check-artifacts: absent 위반 시 FAIL", () => {
  const { tempDir, batchesDir } = setupTempFixture();
  const file1 = "customer-home/server/forbidden.ts";
  fs.writeFileSync(path.join(tempDir, file1), "console.log('forbidden');");

  const spec = {
    T_ABSENT_FAIL: {
      absent: [file1],
    },
  };
  const artifactsPath = path.join(batchesDir, "ARTIFACTS.json");
  fs.writeFileSync(artifactsPath, JSON.stringify(spec, null, 2));

  const result = runCheck("T_ABSENT_FAIL", { repoRoot: tempDir, artifactsPath });
  assert.equal(result.exitCode, 1);
  assert.ok(result.errors.some((e) => e.includes("[ABSENT] Must not exist: " + file1)));

  fs.rmSync(tempDir, { recursive: true, force: true });
});

test("check-artifacts: maxLines 초과 시 FAIL", () => {
  const { tempDir, batchesDir } = setupTempFixture();
  const file1 = "customer-home/server/long.ts";
  fs.writeFileSync(path.join(tempDir, file1), "line1\nline2\nline3\nline4\nline5\n");

  const spec = {
    T_MAXLINES_FAIL: {
      maxLines: [[file1, 3]],
    },
  };
  const artifactsPath = path.join(batchesDir, "ARTIFACTS.json");
  fs.writeFileSync(artifactsPath, JSON.stringify(spec, null, 2));

  const result = runCheck("T_MAXLINES_FAIL", { repoRoot: tempDir, artifactsPath });
  assert.equal(result.exitCode, 1);
  assert.ok(result.errors.some((e) => e.includes("[MAXLINES] " + file1 + " has 5 lines > 3")));

  fs.rmSync(tempDir, { recursive: true, force: true });
});

test("check-artifacts: minCount 미달 시 FAIL", () => {
  const { tempDir, batchesDir } = setupTempFixture();
  const subDir = path.join(tempDir, "customer-home/server/folder");
  fs.mkdirSync(subDir, { recursive: true });
  fs.writeFileSync(path.join(subDir, "f1.ts"), "export const a = 1;");

  const spec = {
    T_MINCOUNT_FAIL: {
      minCount: [["customer-home/server/folder", 3]],
    },
  };
  const artifactsPath = path.join(batchesDir, "ARTIFACTS.json");
  fs.writeFileSync(artifactsPath, JSON.stringify(spec, null, 2));

  const result = runCheck("T_MINCOUNT_FAIL", { repoRoot: tempDir, artifactsPath });
  assert.equal(result.exitCode, 1);
  assert.ok(result.errors.some((e) => e.includes("[MINCOUNT] customer-home/server/folder has 1 files < 3")));

  fs.rmSync(tempDir, { recursive: true, force: true });
});

test("check-artifacts: absent, maxLines, minCount 조건 모두 만족 시 PASS", () => {
  const { tempDir, batchesDir } = setupTempFixture();
  const file1 = "customer-home/server/ok.ts";
  fs.writeFileSync(path.join(tempDir, file1), "line1\nline2\n");
  const subDir = path.join(tempDir, "customer-home/server/folder");
  fs.mkdirSync(subDir, { recursive: true });
  fs.writeFileSync(path.join(subDir, "f1.ts"), "export const a = 1;");

  const spec = {
    T_EXT_ALL_PASS: {
      absent: ["customer-home/server/ghost.ts"],
      maxLines: [[file1, 5]],
      minCount: [["customer-home/server/folder", 1]],
    },
  };
  const artifactsPath = path.join(batchesDir, "ARTIFACTS.json");
  fs.writeFileSync(artifactsPath, JSON.stringify(spec, null, 2));

  const result = runCheck("T_EXT_ALL_PASS", { repoRoot: tempDir, artifactsPath });
  assert.equal(result.exitCode, 0);
  assert.equal(result.errors.length, 0);

  fs.rmSync(tempDir, { recursive: true, force: true });
});

