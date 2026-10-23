import { test, expect } from "vitest";
import path from "node:path";
import fs from "node:fs";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { findDuplicateIndexes, checkIndexes, loadDefinedIndexes } from "./check-indexes.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const baseDir = path.resolve(__dirname, "../..");

test("findDuplicateIndexes: 임시 폴더에 같은 collectionGroup·queryScope·fields 항목이 2번 들었을 때 중복 1건 반환", () => {
  const tmpFile = path.join(os.tmpdir(), `dup-indexes-${Date.now()}.json`);
  try {
    const sampleIndexes = [
      {
        collectionGroup: "dsInbox",
        queryScope: "COLLECTION",
        fields: [
          { fieldPath: "status", order: "ASCENDING" },
          { fieldPath: "receivedAt", order: "ASCENDING" },
        ],
      },
      {
        collectionGroup: "dsInbox",
        queryScope: "COLLECTION",
        fields: [
          { fieldPath: "status", order: "ASCENDING" },
          { fieldPath: "leaseUntil", order: "ASCENDING" },
        ],
      },
      {
        collectionGroup: "dsInbox",
        queryScope: "COLLECTION",
        fields: [
          { fieldPath: "status", order: "ASCENDING" },
          { fieldPath: "receivedAt", order: "ASCENDING" },
        ],
      },
    ];
    fs.writeFileSync(tmpFile, JSON.stringify({ indexes: sampleIndexes }));

    const loaded = loadDefinedIndexes(tmpFile);
    const duplicates = findDuplicateIndexes(loaded);

    expect(duplicates).toHaveLength(1);
    expect(duplicates[0].collectionGroup).toBe("dsInbox");
    expect(duplicates[0].fields).toEqual([
      { fieldPath: "status", order: "ASCENDING" },
      { fieldPath: "receivedAt", order: "ASCENDING" },
    ]);
  } finally {
    if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
  }
});

test("findDuplicateIndexes: 중복 없는 색인 목록은 빈 배열 반환", () => {
  const sampleIndexes = [
    {
      collectionGroup: "users",
      queryScope: "COLLECTION",
      fields: [{ fieldPath: "email", order: "ASCENDING" }],
    },
    {
      collectionGroup: "users",
      queryScope: "COLLECTION",
      fields: [{ fieldPath: "role", order: "ASCENDING" }],
    },
  ];
  const duplicates = findDuplicateIndexes(sampleIndexes);
  expect(duplicates).toEqual([]);
});

test("findDuplicateIndexes: fields 순서가 다르면 다른 색인(중복 아님)", () => {
  const sampleIndexes = [
    {
      collectionGroup: "consultations",
      queryScope: "COLLECTION",
      fields: [
        { fieldPath: "status", order: "ASCENDING" },
        { fieldPath: "createdAt", order: "DESCENDING" },
      ],
    },
    {
      collectionGroup: "consultations",
      queryScope: "COLLECTION",
      fields: [
        { fieldPath: "createdAt", order: "DESCENDING" },
        { fieldPath: "status", order: "ASCENDING" },
      ],
    },
  ];
  const duplicates = findDuplicateIndexes(sampleIndexes);
  expect(duplicates).toEqual([]);
});

test("findDuplicateIndexes: queryScope만 다르면 다른 색인(중복 아님)", () => {
  const sampleIndexes = [
    {
      collectionGroup: "orders",
      queryScope: "COLLECTION",
      fields: [{ fieldPath: "status", order: "ASCENDING" }],
    },
    {
      collectionGroup: "orders",
      queryScope: "COLLECTION_GROUP",
      fields: [{ fieldPath: "status", order: "ASCENDING" }],
    },
  ];
  const duplicates = findDuplicateIndexes(sampleIndexes);
  expect(duplicates).toEqual([]);
});

test("checkIndexes: 중복 색인이 포함된 경우 검증 실패 및 에러 반환", () => {
  const tmpFile = path.join(os.tmpdir(), `check-dup-${Date.now()}.json`);
  try {
    fs.writeFileSync(
      tmpFile,
      JSON.stringify({
        indexes: [
          {
            collectionGroup: "consultationRequests",
            queryScope: "COLLECTION",
            fields: [{ fieldPath: "createdAt", order: "ASCENDING" }],
          },
          {
            collectionGroup: "consultationRequests",
            queryScope: "COLLECTION",
            fields: [{ fieldPath: "createdAt", order: "ASCENDING" }],
          },
        ],
      })
    );
    const res = checkIndexes(baseDir, tmpFile);
    expect(res.pass).toBe(false);
    expect(res.error).toContain("중복");
  } finally {
    if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
  }
});
