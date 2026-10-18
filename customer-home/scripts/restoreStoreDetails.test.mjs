import { describe, it, expect, vi, beforeEach } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { restoreStoreDetails } from "./restore-store-details.mjs";

describe("restoreStoreDetails", () => {
  const tmpBackupPath = path.resolve(__dirname, ".test-backup.json");

  beforeEach(() => {
    if (fs.existsSync(tmpBackupPath)) fs.unlinkSync(tmpBackupPath);
  });

  it("CLI: --backup 누락 시 exit code 1", () => {
    const script = path.resolve(__dirname, "restore-store-details.mjs");
    const res = spawnSync("node", [script], { encoding: "utf8" });
    expect(res.status).toBe(1);
    expect(res.stderr).toContain("--backup");
  });

  it("기본 dry-run: 쓰기 0건, 바뀔 상품·필드 수 반환", async () => {
    const testData = [
      { id: "prod-1", detailImages: ["https://img1.jpg"], detailImagesMobile: ["https://m1.jpg"], detailSource: { prdno: 100 } },
      { id: "prod-2", detailImages: ["https://img2.jpg"] }, // no mobile
    ];
    fs.writeFileSync(tmpBackupPath, JSON.stringify(testData, null, 2), "utf8");

    const updateMock = vi.fn();
    const mockFirestore = {
      collection: () => ({
        doc: () => ({ update: updateMock }),
      }),
    };

    const res = await restoreStoreDetails(
      { backupPath: tmpBackupPath, isApply: false },
      { firestore: mockFirestore }
    );

    expect(res.isApply).toBe(false);
    expect(res.targetCount).toBe(2);
    expect(res.totalFields).toBe(6); // 3 fields each
    expect(updateMock).toHaveBeenCalledTimes(0);
    fs.unlinkSync(tmpBackupPath);
  });

  it("시험(목 Firestore): 복원 후 해당 필드만 원래 값, 다른 필드 불변", async () => {
    const backupData = [
      {
        id: "prod-restore-1",
        name: "코웨이 아이콘 정수기", // backup also contains name/price from full doc snap
        price: 35900,
        detailImages: ["https://old-r2.com/pc/01.webp"],
        detailSource: { prdno: "ICON-01", collectedAt: "2026-10-01" },
        // detailImagesMobile 은 백업에 없음 -> 삭제되어야 함
      },
    ];
    fs.writeFileSync(tmpBackupPath, JSON.stringify(backupData, null, 2), "utf8");

    const updatedPayloads = {};
    const deleteFieldSymbol = Symbol("DELETE_FIELD");

    const mockFirestore = {
      collection: (colName) => ({
        doc: (docId) => ({
          update: vi.fn().mockImplementation(async (payload) => {
            updatedPayloads[docId] = payload;
          }),
          get: vi.fn().mockResolvedValue({
            exists: true,
            data: () => ({
              id: docId,
              name: "코웨이 아이콘 정수기",
              price: 35900,
              ...updatedPayloads[docId],
            }),
          }),
        }),
      }),
    };

    const assertSeedTarget = vi.fn();
    const res = await restoreStoreDetails(
      { backupPath: tmpBackupPath, isApply: true, allowProd: true },
      {
        firestore: mockFirestore,
        assertSeedTarget,
        deleteField: () => deleteFieldSymbol,
      }
    );

    expect(assertSeedTarget).toHaveBeenCalledTimes(1);
    expect(res.isApply).toBe(true);
    expect(res.restoredCount).toBe(1);
    expect(res.verifiedCount).toBe(1);

    const payload = updatedPayloads["prod-restore-1"];
    expect(payload).toBeDefined();

    // 1. 해당 필드만 원래 값 복원
    expect(payload.detailImages).toEqual(["https://old-r2.com/pc/01.webp"]);
    expect(payload.detailSource).toEqual({ prdno: "ICON-01", collectedAt: "2026-10-01" });

    // 2. detailImagesMobile 은 백업에 없었으므로 deleteVal
    expect(payload.detailImagesMobile).toBe(deleteFieldSymbol);

    // 3. 다른 필드(name, price 등)는 update payload 에 절대 포함되지 않음(불변!)
    expect(payload.name).toBeUndefined();
    expect(payload.price).toBeUndefined();
    expect(Object.keys(payload)).toEqual(["detailImages", "detailImagesMobile", "detailSource"]);

    fs.unlinkSync(tmpBackupPath);
  });

  it("--only 옵션: 지정한 ID만 선별 복원", async () => {
    const backupData = [
      { id: "prod-A", detailImages: ["https://a.png"] },
      { id: "prod-B", detailImages: ["https://b.png"] },
    ];
    fs.writeFileSync(tmpBackupPath, JSON.stringify(backupData, null, 2), "utf8");

    const updateCalls = [];
    const mockFirestore = {
      collection: () => ({
        doc: (id) => ({
          update: vi.fn().mockImplementation(async (data) => updateCalls.push({ id, data })),
          get: vi.fn().mockResolvedValue({ exists: true }),
        }),
      }),
    };

    const res = await restoreStoreDetails(
      { backupPath: tmpBackupPath, only: "prod-B", isApply: true },
      { firestore: mockFirestore, assertSeedTarget: () => {}, deleteField: () => "__DEL__" }
    );

    expect(res.restoredCount).toBe(1);
    expect(updateCalls).toHaveLength(1);
    expect(updateCalls[0].id).toBe("prod-B");
    fs.unlinkSync(tmpBackupPath);
  });
});
