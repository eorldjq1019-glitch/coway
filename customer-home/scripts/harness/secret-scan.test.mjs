import fs from "fs";
import path from "path";
import os from "os";
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { checkSecretScan } from "./secret-scan.mjs";

describe("checkSecretScan", () => {
  let tmp;

  beforeEach(() => {
    tmp = fs.mkdtempSync(path.join(os.tmpdir(), "secret-scan-test-"));
    fs.mkdirSync(path.join(tmp, "scripts"), { recursive: true });
  });

  afterEach(() => {
    if (tmp && fs.existsSync(tmp)) {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it("catches fallback in files starting with test", async () => {
    fs.writeFileSync(
      path.join(tmp, "scripts", "testFoo.mjs"),
      'const k = process.env.X_SERVICE_ROLE_KEY || "가짜값123";\n'
    );
    const res = await checkSecretScan(tmp);
    expect(res.pass).toBe(false);
    expect(res.violations.length).toBeGreaterThanOrEqual(1);
    expect(res.violations[0].type).toBe("secret_fallback_literal");
    expect(res.violations[0].file).toContain("testFoo.mjs");
  });

  it("catches sb_secret_ token as hardcoded_secret_token", async () => {
    fs.writeFileSync(
      path.join(tmp, "scripts", "bar.mjs"),
      'const secret = "sb_secret_FAKEFAKEFAKEFAKEFAKEFAKEFAKEFA";\n'
    );
    const res = await checkSecretScan(tmp);
    expect(res.pass).toBe(false);
    const v = res.violations.find((x) => x.type === "hardcoded_secret_token");
    expect(v).toBeDefined();
    expect(v?.file).toContain("bar.mjs");
  });

  it("allows empty fallback and publishable keys", async () => {
    fs.writeFileSync(
      path.join(tmp, "scripts", "ok.mjs"),
      'const a = process.env.X_KEY || "";\nconst b = "sb_publishable_abcdefghijklmnopqrstuvwxyz123456";\n'
    );
    const res = await checkSecretScan(tmp);
    expect(res.pass).toBe(true);
  });

  it("skips .test. and .spec. files containing secrets", async () => {
    fs.writeFileSync(
      path.join(tmp, "scripts", "a.test.mjs"),
      'const secret = "sb_secret_FAKEFAKEFAKEFAKEFAKEFAKEFAKEFA";\n'
    );
    fs.writeFileSync(
      path.join(tmp, "scripts", "b.spec.mjs"),
      'const secret = "sb_secret_FAKEFAKEFAKEFAKEFAKEFAKEFAKEFA";\n'
    );
    const res = await checkSecretScan(tmp);
    expect(res.pass).toBe(true);
  });

  it("handles variations: two secrets per line, length threshold, CRLF", async () => {
    // 2 secrets on one line
    fs.writeFileSync(
      path.join(tmp, "scripts", "multi.mjs"),
      'const s1 = "sb_secret_FAKEFAKEFAKEFAKEFAKEFAKEFAKEFA"; const s2 = "sb_secret_FAKEFAKEFAKEFAKEFAKEFAKEFAKEFA";\n'
    );
    const resMulti = await checkSecretScan(tmp);
    expect(resMulti.pass).toBe(false);
    expect(resMulti.violations.length).toBeGreaterThanOrEqual(1);
    fs.rmSync(path.join(tmp, "scripts", "multi.mjs"));

    // 19 chars -> 0 violations
    fs.writeFileSync(
      path.join(tmp, "scripts", "len19.mjs"),
      'const s = "sb_secret_1234567890123456789";\n'
    );
    const res19 = await checkSecretScan(tmp);
    expect(res19.pass).toBe(true);
    fs.rmSync(path.join(tmp, "scripts", "len19.mjs"));

    // 20 chars -> 1 violation
    fs.writeFileSync(
      path.join(tmp, "scripts", "len20.mjs"),
      'const s = "sb_secret_12345678901234567890";\n'
    );
    const res20 = await checkSecretScan(tmp);
    expect(res20.pass).toBe(false);
    expect(res20.violations.length).toBe(1);
    fs.rmSync(path.join(tmp, "scripts", "len20.mjs"));

    // CRLF line counting
    fs.writeFileSync(
      path.join(tmp, "scripts", "crlf.mjs"),
      'line1\r\nline2\r\nconst k = process.env.X_SERVICE_ROLE_KEY || "가짜값123";\r\nline4\r\n'
    );
    const resCrlf = await checkSecretScan(tmp);
    expect(resCrlf.pass).toBe(false);
    const found = resCrlf.violations.find((v) => v.file.includes("crlf.mjs"));
    expect(found?.line).toBe(3);
  });

  it("ensures no secret literals or code snippets in output string", async () => {
    fs.writeFileSync(
      path.join(tmp, "scripts", "leak.mjs"),
      'const k = process.env.X_SERVICE_ROLE_KEY || "가짜값123";\nconst s = "sb_secret_FAKEFAKEFAKEFAKEFAKEFAKEFAKEFA";\n'
    );
    const res = await checkSecretScan(tmp);
    expect(res.pass).toBe(false);

    // snippet property should not exist
    for (const v of res.violations) {
      expect(v).not.toHaveProperty("snippet");
    }

    const serialized = JSON.stringify(res);
    expect(serialized).not.toContain("가짜값123");
    expect(serialized).not.toContain("FAKEFAKE");
    expect(serialized).not.toContain("sb_secret_");
    expect(res.error).not.toContain("가짜값123");
    expect(res.error).not.toContain("FAKEFAKE");
  });
});
