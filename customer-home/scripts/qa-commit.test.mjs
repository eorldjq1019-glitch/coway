import { describe, it, expect, beforeEach, afterEach } from "vitest";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { execSync } from "node:child_process";
import { currentHead, isFactsCurrent, isCodePath } from "./qa-commit.mjs";

describe("qa-commit gate helper", () => {
  let tempDir;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "qa-commit-test-"));
    execSync("git init", { cwd: tempDir, stdio: "ignore" });
    execSync('git config user.email "test@example.com"', { cwd: tempDir, stdio: "ignore" });
    execSync('git config user.name "Test Runner"', { cwd: tempDir, stdio: "ignore" });
  });

  afterEach(() => {
    if (tempDir && fs.existsSync(tempDir)) {
      try {
        fs.rmSync(tempDir, { recursive: true, force: true });
      } catch {}
    }
  });

  it("같은 해시 true", () => {
    const file1 = path.join(tempDir, "initial.txt");
    fs.writeFileSync(file1, "initial content", "utf8");
    execSync("git add initial.txt", { cwd: tempDir, stdio: "ignore" });
    execSync('git commit -m "initial commit"', { cwd: tempDir, stdio: "ignore" });

    const head = currentHead(tempDir);
    expect(head).toBeTruthy();
    expect(isFactsCurrent(head, tempDir)).toBe(true);
  });

  it("문서만 바뀜 true", () => {
    const file1 = path.join(tempDir, "initial.txt");
    fs.writeFileSync(file1, "initial", "utf8");
    execSync("git add initial.txt", { cwd: tempDir, stdio: "ignore" });
    execSync('git commit -m "initial commit"', { cwd: tempDir, stdio: "ignore" });
    const firstCommit = currentHead(tempDir);

    const docDir = path.join(tempDir, "docs");
    fs.mkdirSync(docDir, { recursive: true });
    fs.writeFileSync(path.join(docDir, "guide.md"), "# Guide", "utf8");
    const batchDir = path.join(tempDir, "_prod_batches");
    fs.mkdirSync(batchDir, { recursive: true });
    fs.writeFileSync(path.join(batchDir, "facts.json"), "{}", "utf8");

    execSync("git add docs _prod_batches", { cwd: tempDir, stdio: "ignore" });
    execSync('git commit -m "update docs and facts"', { cwd: tempDir, stdio: "ignore" });

    expect(isFactsCurrent(firstCommit, tempDir)).toBe(true);
  });

  it("client 파일 바뀜 false", () => {
    const file1 = path.join(tempDir, "initial.txt");
    fs.writeFileSync(file1, "initial", "utf8");
    execSync("git add initial.txt", { cwd: tempDir, stdio: "ignore" });
    execSync('git commit -m "initial commit"', { cwd: tempDir, stdio: "ignore" });
    const firstCommit = currentHead(tempDir);

    const clientDir = path.join(tempDir, "customer-home", "client", "src");
    fs.mkdirSync(clientDir, { recursive: true });
    fs.writeFileSync(path.join(clientDir, "App.tsx"), "// code change", "utf8");

    execSync("git add customer-home", { cwd: tempDir, stdio: "ignore" });
    execSync('git commit -m "update client app"', { cwd: tempDir, stdio: "ignore" });

    expect(isFactsCurrent(firstCommit, tempDir)).toBe(false);
  });

  it("해시 없음 false", () => {
    const file1 = path.join(tempDir, "initial.txt");
    fs.writeFileSync(file1, "initial", "utf8");
    execSync("git add initial.txt", { cwd: tempDir, stdio: "ignore" });
    execSync('git commit -m "initial commit"', { cwd: tempDir, stdio: "ignore" });

    expect(isFactsCurrent(null, tempDir)).toBe(false);
    expect(isFactsCurrent("", tempDir)).toBe(false);
    expect(isFactsCurrent("   ", tempDir)).toBe(false);
    expect(isFactsCurrent("0000000000000000000000000000000000000000", tempDir)).toBe(false);
  });

  function commitFiles(files, msg) {
    for (const [rel, body] of Object.entries(files)) {
      const full = path.join(tempDir, rel);
      fs.mkdirSync(path.dirname(full), { recursive: true });
      fs.writeFileSync(full, body, "utf8");
    }
    execSync("git add -A", { cwd: tempDir, stdio: "ignore" });
    execSync(`git commit -m "${msg}"`, { cwd: tempDir, stdio: "ignore" });
    return currentHead(tempDir);
  }

  it("QAHANG1: 시험 파일만 바뀜 true", () => {
    const first = commitFiles({ "initial.txt": "initial" }, "initial commit");
    commitFiles(
      {
        "customer-home/server/foo.test.ts": "// test",
        "customer-home/client/src/App.test.tsx": "// test",
        "customer-home/scripts/admin-qa/idb-auth.test.mjs": "// test",
      },
      "tests only"
    );
    expect(isFactsCurrent(first, tempDir)).toBe(true);
  });

  it("QAHANG1: check-*.mjs 게이트만 바뀜 true", () => {
    const first = commitFiles({ "initial.txt": "initial" }, "initial commit");
    commitFiles({ "customer-home/scripts/check-admin-qa.mjs": "// gate" }, "gate only");
    expect(isFactsCurrent(first, tempDir)).toBe(true);
  });

  it("QAHANG1: admin-qa/auth.mjs 바뀜 false", () => {
    const first = commitFiles({ "initial.txt": "initial" }, "initial commit");
    commitFiles({ "customer-home/scripts/admin-qa/auth.mjs": "// qa code" }, "qa code");
    expect(isFactsCurrent(first, tempDir)).toBe(false);
  });

  it.each([
    ["customer-home/client/src/App.tsx", true],
    ["customer-home/shared/csp.ts", true],
    ["customer-home/scripts/qa-commit.mjs", true],
    ["customer-home/scripts/admin-qa/auth.mjs", true],
    ["customer-home/scripts/admin-qa/check-integration.mjs", true],
    ["customer-home/server/adminMutations.lead.integration.test.ts", true],
    ["partners-recruiting/server/leadFlow.ts", true],
    ["customer-home/server/foo.test.ts", false],
    ["customer-home/server/foo.spec.ts", false],
    ["customer-home/client/src/App.test.tsx", false],
    ["customer-home/scripts/admin-qa/idb-auth.test.mjs", false],
    ["customer-home/scripts/check-admin-qa.mjs", false],
    ["customer-home/scripts/check-admin-qa.test.mjs", false],
    ["docs/guide.md", false],
  ])("QAHANG1: isCodePath(%s) → %s", (p, expected) => {
    expect(isCodePath(p)).toBe(expected);
  });
});
