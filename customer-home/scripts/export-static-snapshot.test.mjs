import { describe, it, expect, vi, afterEach } from "vitest";
import path from "node:path";
import fs from "node:fs";
import os from "node:os";
import { fileURLToPath } from "node:url";

vi.mock("../server/_core/firestore.js", () => ({
  firestore: {
    collection: (name) => {
      if (name === "products") {
        return {
          limit: () => ({
            get: async () => ({
              empty: false,
              docs: [
                {
                  data: () => ({
                    category: "water-test",
                    categoryName: "정수기 테스트",
                    monthlyFee: 31900,
                    status: "active",
                    // registrationFee deliberately omitted
                  }),
                },
              ],
            }),
          }),
        };
      }
      return {
        doc: () => ({
          get: async () => ({ exists: false, data: () => null }),
        }),
      };
    },
  },
}));

describe("HOTFIX9-D0 & HOTFIX9-F: export-static-snapshot registration fee key absence", () => {
  it("등록비 없는 입력 → 키 부재", async () => {
    const { exportStaticSnapshot } = await import("./export-static-snapshot.mjs");
    const tmpFile = path.join(os.tmpdir(), `test-snapshot-${Date.now()}.json`);
    try {
      const snapshot = await exportStaticSnapshot(tmpFile);
      const item = snapshot.priceRanges.find((p) => p.category === "water-test");
      expect(item).toBeDefined();
      expect(Object.prototype.hasOwnProperty.call(item, "registrationFee")).toBe(false);
      expect("registrationFee" in item).toBe(false);
      expect(fs.existsSync(tmpFile)).toBe(true);
    } finally {
      if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
    }
  });
});

describe("PH13: 에뮬레이터 연결 중에는 저장소 staticSnapshot.json 을 덮어쓰지 않는다", () => {
  const repoSnapshot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "shared", "staticSnapshot.json");
  const emulatorTmp = path.join(os.tmpdir(), "coway-staticSnapshot.emulator.json");
  const savedEnv = process.env.FIRESTORE_EMULATOR_HOST;

  afterEach(() => {
    vi.restoreAllMocks();
    if (savedEnv === undefined) delete process.env.FIRESTORE_EMULATOR_HOST;
    else process.env.FIRESTORE_EMULATOR_HOST = savedEnv;
  });

  it("에뮬레이터 환경변수가 있고 기본 경로면 임시 경로로 우회한다", async () => {
    process.env.FIRESTORE_EMULATOR_HOST = "127.0.0.1:8080";
    const write = vi.spyOn(fs, "writeFileSync").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const { exportStaticSnapshot } = await import("./export-static-snapshot.mjs");
    const snapshot = await exportStaticSnapshot();
    expect(Array.isArray(snapshot.priceRanges)).toBe(true);
    expect(write).toHaveBeenCalledTimes(1);
    expect(path.resolve(String(write.mock.calls[0][0]))).toBe(emulatorTmp);
    expect(path.resolve(String(write.mock.calls[0][0]))).not.toBe(repoSnapshot);
  });

  it("에뮬레이터 환경변수가 없으면 기존처럼 저장소 파일 경로에 쓴다", async () => {
    delete process.env.FIRESTORE_EMULATOR_HOST;
    const write = vi.spyOn(fs, "writeFileSync").mockImplementation(() => {});
    const { exportStaticSnapshot } = await import("./export-static-snapshot.mjs");
    await exportStaticSnapshot();
    expect(write).toHaveBeenCalledTimes(1);
    expect(path.resolve(String(write.mock.calls[0][0]))).toBe(repoSnapshot);
  });

  it("에뮬레이터 환경변수가 있어도 호출자가 명시한 다른 경로는 그대로 쓴다", async () => {
    process.env.FIRESTORE_EMULATOR_HOST = "127.0.0.1:8080";
    const write = vi.spyOn(fs, "writeFileSync").mockImplementation(() => {});
    const explicit = path.join(os.tmpdir(), "ph13-explicit-snapshot.json");
    const { exportStaticSnapshot } = await import("./export-static-snapshot.mjs");
    await exportStaticSnapshot(explicit);
    expect(write).toHaveBeenCalledTimes(1);
    expect(path.resolve(String(write.mock.calls[0][0]))).toBe(path.resolve(explicit));
  });
});
