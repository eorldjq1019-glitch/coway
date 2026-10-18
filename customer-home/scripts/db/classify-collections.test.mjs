import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { classifyCollections } from "./classify-collections.mjs";
import { checkTxLedger } from "./tx-ledger-check.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const expectedPath = path.join(__dirname, "collections.expected.json");

describe("SU2 - classify-collections & tx-ledger", () => {
  it("classify 결과가 expected 와 같음", () => {
    const expected = JSON.parse(fs.readFileSync(expectedPath, "utf8"));
    const result = classifyCollections();

    expect(result.proper.length).toBe(expected.proper.length);
    expect(result.simple.length).toBe(expected.simple.length);
    expect(result.proper.length + result.simple.length).toBe(expected.total);

    expect(result.proper).toEqual(expected.proper);
    expect(result.simple).toEqual(expected.simple);
  });

  it("가짜 소스로 단순→정석 승격 시 탐지 (단순 컬렉션에 정석 기능 사용 시 proper로 이동)", () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "classify-fake-"));
    try {
      const serverDir = path.join(tmpDir, "server");
      fs.mkdirSync(serverDir, { recursive: true });
      const fakeCode = `
        import { firestore } from "./firebase";
        export async function updateConfig(key: string, val: any) {
          await firestore.runTransaction(async (tx) => {
            const ref = firestore.collection("systemConfigs").doc(key);
            tx.set(ref, { val });
          });
        }
      `;
      fs.writeFileSync(path.join(serverDir, "service.ts"), fakeCode, "utf8");

      const result = classifyCollections({ root: tmpDir });
      expect(result.proper).toContain("systemConfigs");

      // expected의 simple에 있던 것이 proper로 승격되었는지 대조
      const expected = JSON.parse(fs.readFileSync(expectedPath, "utf8"));
      const expSimpleSet = new Set(expected.simple);
      const elevated = result.proper.filter((c) => expSimpleSet.has(c));
      expect(elevated).toContain("systemConfigs");
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("ledger 일치 확인 및 줄 하나 빼면 FAIL", () => {
    const customerHomeDir = path.resolve(__dirname, "../..");
    const ledgerPath = path.join(customerHomeDir, "server/repo/tx-ledger.json");
    const raw = JSON.parse(fs.readFileSync(ledgerPath, "utf8"));

    const validRes = checkTxLedger(customerHomeDir);
    expect(validRes.pass).toBe(true);
    expect(validRes.count).toBe(raw.entries.length);

    // 1개 누락된 가짜 ledger 테스트
    const removedOne = { ...raw, entries: raw.entries.slice(1) };

    const invalidRes = checkTxLedger(customerHomeDir, { customLedger: removedOne });
    expect(invalidRes.pass).toBe(false);
    expect(invalidRes.missingInLedger.length).toBe(1);

    // 중복 사이트가 존재하는 가짜 ledger 테스트
    const duplicated = { ...raw, entries: [...raw.entries, raw.entries[0]] };
    const dupRes = checkTxLedger(customerHomeDir, { customLedger: duplicated });
    expect(dupRes.pass).toBe(false);
    expect(dupRes.error).toContain("중복 site 발견");
  });
});
