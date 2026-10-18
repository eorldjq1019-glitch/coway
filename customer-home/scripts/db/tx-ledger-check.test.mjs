import { describe, it, expect, afterEach } from "vitest";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { checkTxLedger } from "./tx-ledger-check.mjs";
import { extractTxSites } from "./extract-tx-sites.mjs";

const tempDirs = [];
function createTempWorkspace() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tx-ledger-test-"));
  tempDirs.push(dir);
  fs.mkdirSync(path.join(dir, "server"), { recursive: true });
  fs.mkdirSync(path.join(dir, "tests"), { recursive: true });
  return dir;
}

afterEach(() => {
  for (const d of tempDirs) {
    try {
      fs.rmSync(d, { recursive: true, force: true });
    } catch {}
  }
  tempDirs.length = 0;
});

describe("tx-ledger-check & extract-tx-sites", () => {
  it("파일 맨 위에 빈 줄 10개를 추가해도 PASS (줄번호 무관)", () => {
    const ws = createTempWorkspace();
    const filePath = path.join(ws, "server/service.ts");
    const code = `
      import { firestore } from "./firebase";
      export async function updateRecord() {
        await firestore.runTransaction(async (tx) => {
          tx.set(docRef, { a: 1 });
        });
      }
    `;
    fs.writeFileSync(filePath, code, "utf8");

    const sitesBefore = extractTxSites(ws);
    expect(sitesBefore).toEqual(["server/service.ts#updateRecord#1"]);

    const ledger = {
      strict: false,
      entries: [{ site: "server/service.ts#updateRecord#1", line: 4 }],
    };
    const resBefore = checkTxLedger(ws, { customLedger: ledger });
    expect(resBefore.pass).toBe(true);

    // 10 blank lines added at the top
    fs.writeFileSync(filePath, "\n".repeat(10) + code, "utf8");

    const sitesAfter = extractTxSites(ws);
    expect(sitesAfter).toEqual(["server/service.ts#updateRecord#1"]);

    const resAfter = checkTxLedger(ws, { customLedger: ledger });
    expect(resAfter.pass).toBe(true);
  });

  it("원장에서 한 줄 빼면 FAIL", () => {
    const ws = createTempWorkspace();
    fs.writeFileSync(
      path.join(ws, "server/service.ts"),
      `
      import { firestore } from "./firebase";
      export async function fnOne() {
        await firestore.runTransaction(async (tx) => { tx.set(r1, {}); });
      }
      export async function fnTwo() {
        await firestore.runTransaction(async (tx) => { tx.set(r2, {}); });
      }
      `,
      "utf8"
    );

    const ledger = {
      strict: false,
      entries: [{ site: "server/service.ts#fnOne#1" }],
    };
    const res = checkTxLedger(ws, { customLedger: ledger });
    expect(res.pass).toBe(false);
    expect(res.missingInLedger).toContain("server/service.ts#fnTwo#1");
  });

  it("같은 함수 안 runTransaction 두 개는 #1·#2 로 구분", () => {
    const ws = createTempWorkspace();
    fs.writeFileSync(
      path.join(ws, "server/dual.ts"),
      `
      import { firestore } from "./firebase";
      export async function dualTx() {
        await firestore.runTransaction(async (tx) => { tx.set(ref1, {}); });
        await firestore.runTransaction(async (tx) => { tx.set(ref2, {}); });
      }
      `,
      "utf8"
    );

    const sites = extractTxSites(ws);
    expect(sites).toEqual(["server/dual.ts#dualTx#1", "server/dual.ts#dualTx#2"]);
  });

  it("익명 콜백 A 에 트랜잭션을 추가해도 익명 콜백 B 의 site 그대로", () => {
    const ws = createTempWorkspace();
    const servicePath = path.join(ws, "server/callbacks.ts");

    // Initially, transaction is only in helperB callback
    const initialCode = `
      import { firestore } from "./firebase";
      export async function doWorkflow() {
        await helperA(async () => {
          console.log("no tx here");
        });
        await helperB(async () => {
          await firestore.runTransaction(async (tx) => { tx.set(refB, {}); });
        });
      }
    `;
    fs.writeFileSync(servicePath, initialCode, "utf8");

    const sitesBefore = extractTxSites(ws);
    expect(sitesBefore).toEqual(["server/callbacks.ts#doWorkflow.helperB@0#1"]);

    // Add transaction into helperA callback
    const updatedCode = `
      import { firestore } from "./firebase";
      export async function doWorkflow() {
        await helperA(async () => {
          await firestore.runTransaction(async (tx) => { tx.set(refA, {}); });
        });
        await helperB(async () => {
          await firestore.runTransaction(async (tx) => { tx.set(refB, {}); });
        });
      }
    `;
    fs.writeFileSync(servicePath, updatedCode, "utf8");

    const sitesAfter = extractTxSites(ws);
    expect(sitesAfter).toEqual([
      "server/callbacks.ts#doWorkflow.helperA@0#1",
      "server/callbacks.ts#doWorkflow.helperB@0#1",
    ]);
    // helperB site remains identical
    expect(sitesAfter).toContain("server/callbacks.ts#doWorkflow.helperB@0#1");
  });

  it("서로 다른 함수 A·B 안의 같은 이름 지역 콜백 handler 는 #A.handler#1·#B.handler#1 로 분리되고 A 변경 시에도 B 유지", () => {
    const ws = createTempWorkspace();
    const servicePath = path.join(ws, "server/handlers.ts");

    const initialCode = `
      import { firestore } from "./firebase";
      export async function A() {
        const handler = () => {
          firestore.runTransaction(async (tx) => { tx.set(refA, {}); });
        };
      }
      export async function B() {
        const handler = () => {
          firestore.runTransaction(async (tx) => { tx.set(refB, {}); });
        };
      }
    `;
    fs.writeFileSync(servicePath, initialCode, "utf8");

    const sitesBefore = extractTxSites(ws);
    expect(sitesBefore).toEqual([
      "server/handlers.ts#A.handler#1",
      "server/handlers.ts#B.handler#1",
    ]);

    // A 의 handler 앞에 트랜잭션 하나를 추가해도 B 의 site 그대로
    const updatedCode = `
      import { firestore } from "./firebase";
      export async function A() {
        firestore.runTransaction(async (tx) => { tx.set(refPre, {}); });
        const handler = () => {
          firestore.runTransaction(async (tx) => { tx.set(refA, {}); });
        };
      }
      export async function B() {
        const handler = () => {
          firestore.runTransaction(async (tx) => { tx.set(refB, {}); });
        };
      }
    `;
    fs.writeFileSync(servicePath, updatedCode, "utf8");

    const sitesAfter = extractTxSites(ws);
    expect(sitesAfter).toEqual([
      "server/handlers.ts#A.handler#1",
      "server/handlers.ts#A#1",
      "server/handlers.ts#B.handler#1",
    ]);
    expect(sitesAfter).toContain("server/handlers.ts#B.handler#1");
  });

  it("strict 에서 raceTest 시험 이름 검증: 부재·it.skip·주석 거부 및 정상 통과", () => {
    const ws = createTempWorkspace();
    fs.writeFileSync(
      path.join(ws, "server/target.ts"),
      `
      import { firestore } from "./firebase";
      export async function targetTx() {
        await firestore.runTransaction(async (tx) => { tx.set(ref, {}); });
      }
      `,
      "utf8"
    );

    const testFileRel = "tests/concurrency.test.ts";
    const testFilePath = path.join(ws, testFileRel);
    const testName = "concurrent reservation lock test";

    const makeLedger = () => ({
      strict: true,
      entries: [
        {
          site: "server/target.ts#targetTx#1",
          domain: "R3",
          newFn: "targetTxNew",
          invariant: "no double claim",
          reads: "docRef",
          guarantee: "행 FOR UPDATE",
          raceTest: `${testFileRel}::${testName}`,
        },
      ],
    });

    // 1. Test file does not exist -> FAIL
    let res = checkTxLedger(ws, { customLedger: makeLedger() });
    expect(res.pass).toBe(false);
    expect(res.raceTestErrors?.[0]).toContain("raceTest 파일 없음");

    // 2. Test file exists, but doesn't have the test -> FAIL
    fs.writeFileSync(testFilePath, `it("other test name", () => {});`, "utf8");
    res = checkTxLedger(ws, { customLedger: makeLedger() });
    expect(res.pass).toBe(false);
    expect(res.raceTestErrors?.[0]).toContain("raceTest 시험 이름 없음");

    // 3. Test has it.skip -> FAIL
    fs.writeFileSync(testFilePath, `it.skip("${testName}", () => {});`, "utf8");
    res = checkTxLedger(ws, { customLedger: makeLedger() });
    expect(res.pass).toBe(false);
    expect(res.raceTestErrors?.[0]).toContain("raceTest 시험 이름 없음");

    // 4. Test name is only in a comment -> FAIL
    fs.writeFileSync(testFilePath, `// it("${testName}", () => {});`, "utf8");
    res = checkTxLedger(ws, { customLedger: makeLedger() });
    expect(res.pass).toBe(false);
    expect(res.raceTestErrors?.[0]).toContain("raceTest 시험 이름 없음");

    // 5. Test name is only a plain string variable -> FAIL
    fs.writeFileSync(testFilePath, `const myTitle = "${testName}";`, "utf8");
    res = checkTxLedger(ws, { customLedger: makeLedger() });
    expect(res.pass).toBe(false);
    expect(res.raceTestErrors?.[0]).toContain("raceTest 시험 이름 없음");

    // 6. Test has valid it(name, ...) -> PASS
    fs.writeFileSync(testFilePath, `it("${testName}", async () => {});`, "utf8");
    res = checkTxLedger(ws, { customLedger: makeLedger() });
    expect(res.pass).toBe(true);

    // 7. Test has valid test(name, ...) -> PASS
    fs.writeFileSync(testFilePath, `test("${testName}", async () => {});`, "utf8");
    res = checkTxLedger(ws, { customLedger: makeLedger() });
    expect(res.pass).toBe(true);
  });
});
