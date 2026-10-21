import { describe, it, expect, beforeEach, afterEach } from "vitest";
import fs from "fs";
import path from "path";
import os from "os";
import { checkPublicProcedures } from "./scan-public-procedures.mjs";

describe("checkPublicProcedures", () => {
  let tmpDir;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "spp-test-"));
    fs.mkdirSync(path.join(tmpDir, "server", "routers"), { recursive: true });
    fs.mkdirSync(path.join(tmpDir, "server", "_core"), { recursive: true });
    fs.mkdirSync(path.join(tmpDir, "scripts", "harness"), { recursive: true });
  });

  afterEach(() => {
    if (tmpDir && fs.existsSync(tmpDir)) {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("별칭 const X = publicProcedure 및 괄호/줄바꿈/미들웨어 포함 공개 프로시저 감지", async () => {
    fs.writeFileSync(
      path.join(tmpDir, "server", "routers", "sample.ts"),
      `
      import { router, publicProcedure } from "../_core/trpc.js";
      const X = publicProcedure;
      const guarded = publicProcedure.use(authMiddleware);
      export const sampleRouter = router({
        foo: X.mutation(async () => {}),
        bar: (publicProcedure).query(async () => {}),
        baz:
          publicProcedure.query(async () => {}),
        qux: publicProcedure.use(logging).query(async () => {}),
        secret: guarded.query(async () => {}),
      });
      `
    );
    fs.writeFileSync(
      path.join(tmpDir, "server", "_core", "systemRouter.ts"),
      `
      import { router, publicProcedure } from "./trpc.js";
      export const systemRouter = router({ health: publicProcedure });
      `
    );
    const wl = ["sample.bar", "sample.baz", "sample.foo", "sample.qux", "system.health"];
    fs.writeFileSync(path.join(tmpDir, "scripts", "harness", "public-procedures.json"), JSON.stringify(wl));

    const res = await checkPublicProcedures(tmpDir);
    expect(res.pass).toBe(true);
    expect(res.found).toEqual(wl);
    expect(res.found).not.toContain("sample.secret");
  });

  it("허용 목록에 있는데 코드에 없는 죽은 항목 FAIL", async () => {
    fs.writeFileSync(
      path.join(tmpDir, "server", "routers", "sample.ts"),
      `
      export const sampleRouter = router({ foo: publicProcedure.query(async () => {}) });
      `
    );
    fs.writeFileSync(
      path.join(tmpDir, "scripts", "harness", "public-procedures.json"),
      JSON.stringify(["sample.foo", "sample.deadItem"])
    );
    const res = await checkPublicProcedures(tmpDir);
    expect(res.pass).toBe(false);
    expect(res.error).toMatch(/죽은 허용목록 항목/);
  });

  it("허용 목록 밖 새 항목 FAIL", async () => {
    fs.writeFileSync(
      path.join(tmpDir, "server", "routers", "sample.ts"),
      `
      export const sampleRouter = router({
        foo: publicProcedure.query(async () => {}),
        extra: publicProcedure.query(async () => {}),
      });
      `
    );
    fs.writeFileSync(
      path.join(tmpDir, "scripts", "harness", "public-procedures.json"),
      JSON.stringify(["sample.foo"])
    );
    const res = await checkPublicProcedures(tmpDir);
    expect(res.pass).toBe(false);
    expect(res.error).toMatch(/허가되지 않은/);
    expect(res.unauthorized).toContain("sample.extra");
  });

  it("시험 파일(*.test.ts) 가짜 정의는 무시", async () => {
    fs.writeFileSync(
      path.join(tmpDir, "server", "routers", "sample.test.ts"),
      `
      export const testRouter = router({ fake: publicProcedure.query(async () => {}) });
      `
    );
    fs.writeFileSync(
      path.join(tmpDir, "scripts", "harness", "public-procedures.json"),
      JSON.stringify([])
    );
    const res = await checkPublicProcedures(tmpDir);
    expect(res.pass).toBe(true);
    expect(res.found).toEqual([]);
  });

  it("실제 저장소 검증 일치", async () => {
    const repoRoot = path.resolve(__dirname, "..", "..");
    const res = await checkPublicProcedures(repoRoot);
    expect(res.pass).toBe(true);
    expect(res.count).toBeGreaterThan(0);
  });
});
