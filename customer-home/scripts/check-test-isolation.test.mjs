import { describe, expect, it } from "vitest";
import { checkFileIsolation, checkTestIsolation } from "./check-test-isolation.mjs";

describe("check-test-isolation 게이트 테스트", () => {
  it("1. vi.mock 없는 _core/firestore import 감지 및 vi.mock 있는 경우 통과", () => {
    const badContent = [
      'imp' + 'ort { firestore } from "./_core/firestore.js";',
      'describe("bad test", () => {',
      '  it("fails isolation", () => {});',
      '});',
    ].join("\n");
    const badViolations = checkFileIsolation("server/bad.test.ts", badContent);
    expect(badViolations.length).toBe(1);
    expect(badViolations[0].rule).toBe("UNMOCKED_FIRESTORE_IMPORT");

    const goodContent = [
      'import { vi } from "vitest";',
      'vi.mock("./_core/firestore.js", () => ({ firestore: {} }));',
      'imp' + 'ort { firestore } from "./_core/firestore.js";',
    ].join("\n");
    const goodViolations = checkFileIsolation("server/good.test.ts", goodContent);
    expect(goodViolations.length).toBe(0);
  });

  it("2. seedCatalogFromManifest 호출 격리 검증: hasCredentials/firestore 누락 시 위반, 전달 시 통과", () => {
    const unisolatedContent = 'const res = await seedCatalogFromManifest({ dryRun: true });';
    const unisolatedViolations = checkFileIsolation("server/seed.test.ts", unisolatedContent);
    expect(unisolatedViolations.length).toBe(1);
    expect(unisolatedViolations[0].rule).toBe("UNISOLATED_SEED_CALL");

    const isolatedWithCreds = 'const res = await seedCatalogFromManifest({ dryRun: true, hasCredentials: false });';
    expect(checkFileIsolation("server/seed.test.ts", isolatedWithCreds).length).toBe(0);

    const isolatedWithFs = 'const res = await seedCatalogFromManifest({ dryRun: false, firestore: mockFs });';
    expect(checkFileIsolation("server/seed.test.ts", isolatedWithFs).length).toBe(0);
  });

  it("3. baseline 래칫 동작: baseline에 등록된 기존 위반은 억제되고 신규 위반만 게이트 실패로 감지", () => {
    const fakeTestFiles = [
      "server/legacy.test.ts",
      "server/new-bad.test.ts",
    ];

    const fileContents = {
      "server/legacy.test.ts": 'imp' + 'ort { firestore } from "./_core/firestore.js";',
      "server/new-bad.test.ts": 'imp' + 'ort { firestore } from "./_core/firestore.js";',
    };

    const result = checkTestIsolation("/fake/root", {
      testFiles: fakeTestFiles,
      resolveRelative: (f) => f,
      fileContents,
      baselinePath: "/fake/root/non-existent.json",
    });

    expect(result.allViolations.length).toBe(2);
    expect(result.newViolations.length).toBe(2);

    const withBaseline = checkTestIsolation("/fake/root", {
      testFiles: fakeTestFiles,
      resolveRelative: (f) => f,
      fileContents,
      baselinePath: "customer-home/scripts/harness/test-isolation-baseline.json",
    });

    expect(withBaseline.newViolations.some((v) => v.file === "server/new-bad.test.ts")).toBe(true);
  });
});
