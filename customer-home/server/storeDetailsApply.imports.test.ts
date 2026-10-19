import { describe, it, expect, vi } from "vitest";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// 이 시험 프로세스는 Firestore 를 쓰지 않는다 — 실제 import 는 자식 프로세스에서만
vi.mock("./_core/firestore.js", () => ({ firestore: {} }));

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const customerHomeDir = path.resolve(__dirname, "..");
const scriptPath = path.resolve(customerHomeDir, "scripts/apply-store-details.mjs");

const loaderCode = `
export async function resolve(specifier, context, nextResolve) {
  try { return await nextResolve(specifier, context); }
  catch (err) {
    if (specifier.endsWith(".js")) {
      try { return await nextResolve(specifier.slice(0, -3) + ".ts", context); } catch {}
    }
    throw err;
  }
}
`;

describe("storeDetailsApply imports & loader", () => {
  it("로더 없이 firestore.js import 시 ERR_MODULE_NOT_FOUND 발생 확인", () => {
    const noLoaderEval = `
      try {
        await import("./server/_core/firestore.js");
        process.exit(0);
      } catch (err) {
        if (err && typeof err === "object" && "code" in err && err.code === "ERR_MODULE_NOT_FOUND") {
          process.exit(101);
        }
        process.exit(1);
      }
    `;
    const res = spawnSync(process.execPath, ["--input-type=module", "-e", noLoaderEval], {
      cwd: customerHomeDir,
      encoding: "utf8",
    });
    expect(res.status).toBe(101);
  });

  it("로더 등록 후 firestore.js import 시 ERR_MODULE_NOT_FOUND 없이 모듈 해석 성공", () => {
    const loaderEval = `
      import { register } from "node:module";
      const loader = ${JSON.stringify(loaderCode)};
      register("data:text/javascript;base64," + Buffer.from(loader).toString("base64"), import.meta.url);

      try {
        await import("./server/_core/firestore.js");
        process.exit(0);
      } catch (err) {
        if (err && typeof err === "object" && "code" in err && err.code === "ERR_MODULE_NOT_FOUND") {
          process.exit(101);
        }
        // 초기화 중 자격증명 오류 등은 모듈 해석 성공 후 런타임 단계이므로 정상 통과
        process.exit(0);
      }
    `;
    const res = spawnSync(process.execPath, ["--input-type=module", "-e", loaderEval], {
      cwd: customerHomeDir,
      encoding: "utf8",
    });
    expect(res.status).toBe(0);
  });

  it("apply-store-details.mjs 파일이 register()를 올바르게 호출하고 상대경로 정적 import를 배제", () => {
    const content = fs.readFileSync(scriptPath, "utf8");
    expect(content).toContain("register(");

    const registerIndex = content.indexOf("register(");
    expect(registerIndex).toBeGreaterThan(0);

    // 상대 경로(프로젝트 내부 TS) 정적 import가 없어야 함
    const relativeStaticImports = content.match(/^import\s+.*from\s+["'](\.[^"']+)["']/gm);
    expect(relativeStaticImports).toBeNull();

    // storeDetailsApply.ts 및 firestore.js 동적 import가 register() 뒤에 위치
    const dynamicStoreDetailsIndex = content.indexOf('import("../server/db/storeDetailsApply.ts")');
    const dynamicFirestoreIndex = content.indexOf('import("../server/_core/firestore.js")');

    expect(dynamicStoreDetailsIndex).toBeGreaterThan(registerIndex);
    expect(dynamicFirestoreIndex).toBeGreaterThan(registerIndex);
  });
});
