import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { buildSceneAssets } from "./build-scene-assets.mjs";

describe("buildSceneAssets", () => {
  it("같은 입력으로 두 번 실행 시 두 번째에 파일 바이트가 동일하다", () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "scene-test-1-"));
    const assetsDir = path.join(tempDir, "assets");
    const outFile = path.join(tempDir, "sceneAssets.generated.json");
    fs.mkdirSync(assetsDir, { recursive: true });

    fs.writeFileSync(path.join(assetsDir, "room_empty.webp"), "fake-image");

    const t1 = new Date("2026-01-01T00:00:00.000Z");
    const t2 = new Date("2026-01-02T00:00:00.000Z");

    buildSceneAssets({ assetsDir, outFile, now: t1 });
    const bytes1 = fs.readFileSync(outFile);

    buildSceneAssets({ assetsDir, outFile, now: t2 });
    const bytes2 = fs.readFileSync(outFile);

    assert.deepEqual(bytes1, bytes2);
    const parsed = JSON.parse(bytes2.toString("utf-8"));
    assert.equal(parsed.generatedAt, t1.toISOString());

    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it("자산 하나 추가 시 generatedAt이 바뀐다", () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "scene-test-2-"));
    const assetsDir = path.join(tempDir, "assets");
    const outFile = path.join(tempDir, "sceneAssets.generated.json");
    fs.mkdirSync(assetsDir, { recursive: true });

    fs.writeFileSync(path.join(assetsDir, "room_empty.webp"), "fake-image");

    const t1 = new Date("2026-01-01T00:00:00.000Z");
    const t2 = new Date("2026-01-02T00:00:00.000Z");

    buildSceneAssets({ assetsDir, outFile, now: t1 });
    const data1 = JSON.parse(fs.readFileSync(outFile, "utf-8"));
    assert.equal(data1.generatedAt, t1.toISOString());

    fs.writeFileSync(path.join(assetsDir, "kitchen_empty.png"), "fake-image-2");

    buildSceneAssets({ assetsDir, outFile, now: t2 });
    const data2 = JSON.parse(fs.readFileSync(outFile, "utf-8"));
    assert.equal(data2.generatedAt, t2.toISOString());
    assert.equal(data2.emptyAssets.length, 2);

    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it("기존 파일 JSON이 깨진 경우 새로 쓴다", () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "scene-test-3-"));
    const assetsDir = path.join(tempDir, "assets");
    const outFile = path.join(tempDir, "sceneAssets.generated.json");
    fs.mkdirSync(assetsDir, { recursive: true });

    fs.writeFileSync(path.join(assetsDir, "room_empty.webp"), "fake-image");
    fs.writeFileSync(outFile, "{ broken json content", "utf-8");

    const t = new Date("2026-01-03T00:00:00.000Z");
    buildSceneAssets({ assetsDir, outFile, now: t });

    const data = JSON.parse(fs.readFileSync(outFile, "utf-8"));
    assert.equal(data.generatedAt, t.toISOString());
    assert.deepEqual(data.emptyAssets, ["room_empty.webp"]);

    fs.rmSync(tempDir, { recursive: true, force: true });
  });
});
