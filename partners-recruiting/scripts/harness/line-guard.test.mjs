import assert from "node:assert/strict";
import fs from "fs";
import os from "os";
import path from "path";
import { checkLineGuard } from "./line-guard.mjs";

const rootTmp = fs.mkdtempSync(path.join(os.tmpdir(), "lineguard-"));

function setupCaseDir(caseName, baselineObj, files) {
  const caseDir = path.join(rootTmp, caseName);
  fs.mkdirSync(path.join(caseDir, "scripts/harness"), { recursive: true });
  if (baselineObj !== null) {
    fs.writeFileSync(
      path.join(caseDir, "scripts/harness/line-limit-baseline.json"),
      JSON.stringify(baselineObj),
      "utf8"
    );
  }
  for (const [rel, lines] of Object.entries(files)) {
    const full = path.join(caseDir, rel);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, "x\n".repeat(lines), "utf8");
  }
  return caseDir;
}

try {
  // Case 1: 기준 {maxOver200Files:0, files:[]}, 초과 파일 없음 -> pass
  {
    const dir = setupCaseDir("c1", { maxOver200Files: 0, files: [] }, { "client/src/ok.ts": 50 });
    const res = checkLineGuard(dir);
    assert.equal(res.pass, true);
  }

  // Case 2: 기준 {maxOver200Files:1, files:[{path:"client/src/a.ts", lines:210}]}, 실제 a.ts 210줄 -> pass
  {
    const dir = setupCaseDir(
      "c2",
      { maxOver200Files: 1, files: [{ path: "client/src/a.ts", lines: 210 }] },
      { "client/src/a.ts": 210 }
    );
    const res = checkLineGuard(dir);
    assert.equal(res.pass, true);
  }

  // Case 3: 위와 같은 기준, a.ts 가 211줄로 커짐 -> fail, 오류에 더 커짐 과 client/src/a.ts 포함
  {
    const dir = setupCaseDir(
      "c3",
      { maxOver200Files: 1, files: [{ path: "client/src/a.ts", lines: 210 }] },
      { "client/src/a.ts": 211 }
    );
    const res = checkLineGuard(dir);
    assert.equal(res.pass, false);
    assert.ok(typeof res.error === "string" && res.error.includes("더 커짐"));
    assert.ok(typeof res.error === "string" && res.error.includes("client/src/a.ts"));
  }

  // Case 4: 교체 케이스 - 기준은 케이스 2와 같고 a.ts 는 150줄로 줄었는데 server/b.ts 가 205줄
  // -> fail, 오류에 신규 200줄 초과 와 server/b.ts 포함 (개수는 1개로 같지만 실패해야 함)
  {
    const dir = setupCaseDir(
      "c4",
      { maxOver200Files: 1, files: [{ path: "client/src/a.ts", lines: 210 }] },
      { "client/src/a.ts": 150, "server/b.ts": 205 }
    );
    const res = checkLineGuard(dir);
    assert.equal(res.pass, false);
    assert.ok(typeof res.error === "string" && res.error.includes("신규 200줄 초과"));
    assert.ok(typeof res.error === "string" && res.error.includes("server/b.ts"));
  }

  // Case 5: 기준 {maxOver200Files:0, files:[]}, client/src/c.tsx 201줄 -> fail
  {
    const dir = setupCaseDir("c5", { maxOver200Files: 0, files: [] }, { "client/src/c.tsx": 201 });
    const res = checkLineGuard(dir);
    assert.equal(res.pass, false);
  }

  // Case 6: 기준 파일 없음 -> fail, 오류에 baseline 포함
  {
    const dir = setupCaseDir("c6", null, {});
    const res = checkLineGuard(dir);
    assert.equal(res.pass, false);
    assert.ok(typeof res.error === "string" && res.error.includes("baseline"));
  }

  console.log("PASS line-guard (6 cases)");
} finally {
  fs.rmSync(rootTmp, { recursive: true, force: true });
}
