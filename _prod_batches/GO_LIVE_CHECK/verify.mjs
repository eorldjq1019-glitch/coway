import fs from "fs";
import path from "path";

function verify() {
  console.log("=== Running GO_LIVE_CHECK Verification Gate ===");

  const baseDir = import.meta.dirname;

  const sweepPath = path.resolve(baseDir, "sweep.json");
  if (!fs.existsSync(sweepPath)) {
    console.error("FAIL: sweep.json does not exist at " + sweepPath);
    process.exit(1);
  }

  let sweepData;
  try {
    sweepData = JSON.parse(fs.readFileSync(sweepPath, "utf8"));
  } catch (err) {
    console.error("FAIL: Could not parse sweep.json:", err.message);
    process.exit(1);
  }

  if (!Array.isArray(sweepData) || sweepData.length !== 32) {
    console.error(`FAIL: sweep.json must contain exactly 32 routes, but found ${Array.isArray(sweepData) ? sweepData.length : "non-array"}`);
    process.exit(1);
  }

  let totalSweepShots = 0;
  for (let i = 0; i < sweepData.length; i++) {
    const item = sweepData[i];
    if (!item.route || typeof item.route !== "string") {
      console.error(`FAIL: Route at index ${i} missing route string`);
      process.exit(1);
    }
    if (!item.status || (item.status !== "PASS" && item.status !== "FAIL")) {
      console.error(`FAIL: Route ${item.route} status must be PASS or FAIL, got: ${item.status}`);
      process.exit(1);
    }
    if (!item.shots || typeof item.shots !== "object") {
      console.error(`FAIL: Route ${item.route} missing shots object`);
      process.exit(1);
    }

    const shot375 = item.shots["375"];
    const shot1280 = item.shots["1280"];
    if (!shot375 || !shot1280) {
      console.error(`FAIL: Route ${item.route} missing 375 or 1280 screenshot path`);
      process.exit(1);
    }

    const file375 = path.resolve(baseDir, shot375);
    const file1280 = path.resolve(baseDir, shot1280);

    if (!fs.existsSync(file375)) {
      console.error(`FAIL: Screenshot file missing: ${file375}`);
      process.exit(1);
    }
    if (!fs.existsSync(file1280)) {
      console.error(`FAIL: Screenshot file missing: ${file1280}`);
      process.exit(1);
    }

    totalSweepShots += 2;
    if (item.detailShot && fs.existsSync(path.resolve(baseDir, item.detailShot))) {
      totalSweepShots += 1;
    }
  }

  console.log(`PASS: sweep.json has 32 valid route entries with ${totalSweepShots} screenshot files verified on disk.`);

  const pathsFilePath = path.resolve(baseDir, "paths.json");
  if (!fs.existsSync(pathsFilePath)) {
    console.error("FAIL: paths.json does not exist at " + pathsFilePath);
    process.exit(1);
  }

  let pathsData;
  try {
    pathsData = JSON.parse(fs.readFileSync(pathsFilePath, "utf8"));
  } catch (err) {
    console.error("FAIL: Could not parse paths.json:", err.message);
    process.exit(1);
  }

  if (!Array.isArray(pathsData) || pathsData.length !== 5) {
    console.error(`FAIL: paths.json must contain exactly 5 core paths, but found ${Array.isArray(pathsData) ? pathsData.length : "non-array"}`);
    process.exit(1);
  }

  let totalPathShots = 0;
  for (let i = 0; i < pathsData.length; i++) {
    const item = pathsData[i];
    if (!item.path || !item.name || !item.status) {
      console.error(`FAIL: Path item at index ${i} missing path, name, or status`);
      process.exit(1);
    }
    if (!Array.isArray(item.shots) || item.shots.length < 2) {
      console.error(`FAIL: Path ${item.path} (${item.name}) must have at least 2 screenshots, found ${item.shots?.length}`);
      process.exit(1);
    }

    for (const shotRel of item.shots) {
      const shotFile = path.resolve(baseDir, shotRel);
      if (!fs.existsSync(shotFile)) {
        console.error(`FAIL: Path ${item.path} screenshot missing on disk: ${shotFile}`);
        process.exit(1);
      }
      totalPathShots++;
    }
  }

  console.log(`PASS: paths.json has 5 core paths with ${totalPathShots} screenshot files verified on disk.`);
  console.log(`=== All verification gates PASSED! (Total screenshots verified: ${totalSweepShots + totalPathShots}) ===`);
  process.exit(0);
}

verify();
