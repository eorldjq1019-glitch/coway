import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import fs from "node:fs";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { execSync } from "node:child_process";
import { checkIndexes } from "./check-indexes.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const baseDir = path.resolve(__dirname, "../..");

test("check-indexes: 정상 firestore.indexes.json 구성 시 검증 통과", () => {
  const res = checkIndexes(baseDir);
  assert.equal(res.pass, true);
  assert.ok(res.count >= 15);
});

test("check-indexes: 인덱스가 누락된 경우 실패 및 exit 1 반환", () => {
  const tmpFile = path.join(os.tmpdir(), `incomplete-indexes-${Date.now()}.json`);
  try {
    fs.writeFileSync(
      tmpFile,
      JSON.stringify({
        indexes: [
          {
            collectionGroup: "consultationActivities",
            fields: [{ fieldPath: "consultationId" }, { fieldPath: "createdAt" }],
          },
        ],
      })
    );

    const res = checkIndexes(baseDir, tmpFile);
    assert.equal(res.pass, false);
    assert.ok(res.error.includes("누락된 복합 인덱스"));
  } finally {
    if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
  }
});
