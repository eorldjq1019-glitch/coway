import * as nodeTest from "node:test";
import * as nodeAssert from "node:assert/strict";

const { test, expect } = process.env.VITEST ? await import("vitest") : {
  test: nodeTest.default || nodeTest.test,
  expect: (actual) => ({
    toBe: (expected) => nodeAssert.strictEqual(actual, expected),
    toBeTruthy: () => nodeAssert.ok(actual),
    toBeFalsy: () => nodeAssert.ok(!actual),
    toContain: (expected) => nodeAssert.ok(
      String(actual).includes(expected),
      `Expected "${actual}" to contain "${expected}"`
    ),
  }),
};

import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { minMajor, checkNodeEngines } from "./check-node-engines.mjs";

test("minMajor parses major versions correctly", () => {
  expect(minMajor(">=22")).toBe(22);
  expect(minMajor(">=22.12.0")).toBe(22);
  expect(minMajor("^20")).toBe(20);
  expect(minMajor("22.x")).toBe(22);
  expect(minMajor("^18 || ^20 || >=22")).toBe(18);
  expect(minMajor(">=18 <23")).toBe(18);
  expect(minMajor("abc")).toBe(null);
});

test("checkNodeEngines: (a) engines 없음 -> 실패", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "node-engines-a-"));
  try {
    fs.writeFileSync(
      path.join(tmpDir, "package.json"),
      JSON.stringify({ name: "test-app-a", version: "1.0.0" }, null, 2),
      "utf8"
    );
    const res = checkNodeEngines(tmpDir);
    expect(res.pass).toBe(false);
    expect(res.error).toContain("engines.node 미지정");
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("checkNodeEngines: (b) 앱 20.x + dep engines >=22 -> 실패, 메시지에 dep 이름 & 깨뜨리기 확인", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "node-engines-b-"));
  try {
    fs.writeFileSync(
      path.join(tmpDir, "package.json"),
      JSON.stringify({
        name: "test-app-b",
        version: "1.0.0",
        engines: { node: "20.x" },
        dependencies: { "heavy-dep": "^1.0.0" },
      }, null, 2),
      "utf8"
    );
    const depDir = path.join(tmpDir, "node_modules", "heavy-dep");
    fs.mkdirSync(depDir, { recursive: true });
    fs.writeFileSync(
      path.join(depDir, "package.json"),
      JSON.stringify({
        name: "heavy-dep",
        version: "2.0.0",
        engines: { node: ">=22" },
      }, null, 2),
      "utf8"
    );

    const res = checkNodeEngines(tmpDir);
    // 깨뜨리기 확인: (b) 가 실패하지 않으면 테스트가 실패해야 한다.
    if (res.pass !== false) {
      throw new Error("깨뜨리기 확인 실패: 앱 20.x + dep >=22 환경에서 checkNodeEngines가 통과했습니다.");
    }
    expect(res.pass).toBe(false);
    expect(res.error).toContain("heavy-dep");
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("checkNodeEngines: (c) 앱 22.x + dep >=22 -> 통과", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "node-engines-c-"));
  try {
    fs.writeFileSync(
      path.join(tmpDir, "package.json"),
      JSON.stringify({
        name: "test-app-c",
        version: "1.0.0",
        engines: { node: "22.x" },
        dependencies: { "modern-dep": "^1.0.0" },
      }, null, 2),
      "utf8"
    );
    const depDir = path.join(tmpDir, "node_modules", "modern-dep");
    fs.mkdirSync(depDir, { recursive: true });
    fs.writeFileSync(
      path.join(depDir, "package.json"),
      JSON.stringify({
        name: "modern-dep",
        version: "1.0.0",
        engines: { node: ">=22" },
      }, null, 2),
      "utf8"
    );

    const res = checkNodeEngines(tmpDir);
    expect(res.pass).toBe(true);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("checkNodeEngines: (d) dep engines 없음 -> 통과", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "node-engines-d-"));
  try {
    fs.writeFileSync(
      path.join(tmpDir, "package.json"),
      JSON.stringify({
        name: "test-app-d",
        version: "1.0.0",
        engines: { node: "22.x" },
        dependencies: { "legacy-dep": "^1.0.0" },
      }, null, 2),
      "utf8"
    );
    const depDir = path.join(tmpDir, "node_modules", "legacy-dep");
    fs.mkdirSync(depDir, { recursive: true });
    fs.writeFileSync(
      path.join(depDir, "package.json"),
      JSON.stringify({
        name: "legacy-dep",
        version: "1.0.0",
      }, null, 2),
      "utf8"
    );

    const res = checkNodeEngines(tmpDir);
    expect(res.pass).toBe(true);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
