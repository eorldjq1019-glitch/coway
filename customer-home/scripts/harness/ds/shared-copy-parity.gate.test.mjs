import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { run, name, PAIRS } from "./shared-copy-parity.gate.mjs";

function setupMockPairDirs() {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "shared-copy-test-"));
  const custDir = path.join(tmpRoot, "customer-home", "shared");
  const partDir = path.join(tmpRoot, "partners-recruiting", "shared");
  fs.mkdirSync(custDir, { recursive: true });
  fs.mkdirSync(partDir, { recursive: true });

  for (const file of PAIRS) {
    const content = `export const test = "${file}";\n`;
    fs.writeFileSync(path.join(custDir, file), content, "utf-8");
    fs.writeFileSync(path.join(partDir, file), content, "utf-8");
  }

  const baseDir = path.join(tmpRoot, "customer-home");
  const cleanup = () => {
    try {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    } catch {}
  };
  return { tmpRoot, custDir, partDir, baseDir, cleanup };
}

describe("shared-copy-parity.gate (단위)", () => {
  it("총 6개 쌍 목록이 게이트에 정의되어 있다", () => {
    expect(PAIRS).toEqual([
      "consultationCore.ts",
      "tokenHash.ts",
      "phoneHash.ts",
      "stripUndefined.ts",
      "phoneNormalize.ts",
      "landingTextFields.json",
    ]);
  });

  it("두 벌이 완전히 같으면 PASS", async () => {
    const env = setupMockPairDirs();
    try {
      const res = await run(env.baseDir);
      expect(res.pass).toBe(true);
      expect(res.name).toBe(name);
    } finally {
      env.cleanup();
    }
  });

  it("한 바이트 다르면 FAIL(해당 파일명 출력)", async () => {
    const env = setupMockPairDirs();
    try {
      const target = path.join(env.partDir, "consultationCore.ts");
      fs.appendFileSync(target, "\n// 1 byte diff");
      const res = await run(env.baseDir);
      expect(res.pass).toBe(false);
      expect(res.error).toContain("consultationCore.ts");
    } finally {
      env.cleanup();
    }
  });

  it("한쪽 파일이 없으면 FAIL", async () => {
    const env = setupMockPairDirs();
    try {
      fs.unlinkSync(path.join(env.custDir, "tokenHash.ts"));
      const res = await run(env.baseDir);
      expect(res.pass).toBe(false);
      expect(res.error).toContain("tokenHash.ts");
    } finally {
      env.cleanup();
    }
  });

  it("임시 폴더 사본이 CRLF·원본 LF(내용 같음) → pass true", async () => {
    const env = setupMockPairDirs();
    try {
      const target = path.join(env.partDir, "stripUndefined.ts");
      const lfContent = fs.readFileSync(target, "utf-8");
      const crlfContent = lfContent.replace(/\n/g, "\r\n");
      fs.writeFileSync(target, crlfContent, "utf-8");

      const res = await run(env.baseDir);
      expect(res.pass).toBe(true);
    } finally {
      env.cleanup();
    }
  });

  it("BOM 만 다름 → pass false", async () => {
    const env = setupMockPairDirs();
    try {
      const target = path.join(env.partDir, "stripUndefined.ts");
      const content = fs.readFileSync(target);
      const bomBuffer = Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), content]);
      fs.writeFileSync(target, bomBuffer);

      const res = await run(env.baseDir);
      expect(res.pass).toBe(false);
      expect(res.error).toContain("stripUndefined.ts");
    } finally {
      env.cleanup();
    }
  });
});
