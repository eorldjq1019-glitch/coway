import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { run, name, PAIRS } from "./copy-parity.gate.mjs";

const VALID_FIRST_LINE =
  "// DS 복사본 쌍: customer-home/server/ds ↔ partners-recruiting/server/ds — 바이트 동일 유지(partners copyParity.test.ts)";

function setupMockPairDirs() {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "ds-copy-test-"));
  const custDir = path.join(tmpRoot, "customer-home", "server", "ds");
  const partDir = path.join(tmpRoot, "partners-recruiting", "server", "ds");
  fs.mkdirSync(custDir, { recursive: true });
  fs.mkdirSync(partDir, { recursive: true });

  for (const file of PAIRS) {
    const content = `${VALID_FIRST_LINE}\nexport const test = "${file}";\n`;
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

describe("copy-parity.gate (단위)", () => {
  it("⑤ 총 9개 쌍(DS4 4개 + DS6 5개) 목록이 게이트에 정의되어 있다", () => {
    expect(PAIRS).toEqual([
      "protocol.ts",
      "control.ts",
      "fsGuard.ts",
      "boot.ts",
      "inboxTypes.ts",
      "inboxAllow.ts",
      "inboxPg.ts",
      "inboxFs.ts",
      "inboxSubmit.ts",
    ]);
  });

  it("① 두 벌이 완전히 같으면 PASS", async () => {
    const env = setupMockPairDirs();
    try {
      const res = await run(env.baseDir);
      expect(res.pass).toBe(true);
      expect(res.name).toBe(name);
    } finally {
      env.cleanup();
    }
  });

  it("② 한 바이트 다르면 FAIL(해당 파일명 출력)", async () => {
    const env = setupMockPairDirs();
    try {
      const target = path.join(env.partDir, "inboxSubmit.ts");
      fs.appendFileSync(target, "\n// 1 byte diff");
      const res = await run(env.baseDir);
      expect(res.pass).toBe(false);
      expect(res.error).toContain("inboxSubmit.ts");
    } finally {
      env.cleanup();
    }
  });

  it("③ 한쪽 파일이 없으면 FAIL", async () => {
    const env = setupMockPairDirs();
    try {
      fs.unlinkSync(path.join(env.custDir, "inboxPg.ts"));
      const res = await run(env.baseDir);
      expect(res.pass).toBe(false);
      expect(res.error).toContain("inboxPg.ts");
    } finally {
      env.cleanup();
    }
  });

  it("④ 첫 줄 주석이 다르면 FAIL", async () => {
    const env = setupMockPairDirs();
    try {
      const target = path.join(env.custDir, "inboxTypes.ts");
      fs.writeFileSync(target, "// Wrong first line\nexport const x = 1;\n", "utf-8");
      fs.writeFileSync(path.join(env.partDir, "inboxTypes.ts"), "// Wrong first line\nexport const x = 1;\n", "utf-8");
      const res = await run(env.baseDir);
      expect(res.pass).toBe(false);
      expect(res.error).toContain("inboxTypes.ts");
    } finally {
      env.cleanup();
    }
  });
});
