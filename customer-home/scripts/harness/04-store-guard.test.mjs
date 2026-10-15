import { describe, it, expect, vi } from "vitest";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { execSync } from "node:child_process";
import {
  checkIndexHashMatch,
  checkFirestoreStoreRulesContent,
  checkWiring,
  runFullBuild,
  REQUIRED_GATE_NAMES,
} from "./04-store-guard.mjs";

vi.mock("node:child_process", () => ({
  execSync: vi.fn(),
}));

describe("04-store-guard", () => {
  it("index 해시 일치: 해시 다르면 FAIL, 같으면 PASS (임시 폴더)", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "store-guard-test-"));
    try {
      const distDir = path.join(tmp, "dist");
      const distPublicDir = path.join(distDir, "public");
      fs.mkdirSync(distPublicDir, { recursive: true });

      // 하나라도 없으면 FAIL
      expect(checkIndexHashMatch(tmp).pass).toBe(false);

      // 해시 다르면 FAIL
      fs.writeFileSync(path.join(distDir, "index.html"), "<html>1</html>");
      fs.writeFileSync(path.join(distPublicDir, "index.html"), "<html>2</html>");
      const failRes = checkIndexHashMatch(tmp);
      expect(failRes.pass).toBe(false);
      expect(failRes.error).toContain("해시 불일치");

      // 해시 같으면 PASS
      fs.writeFileSync(path.join(distPublicDir, "index.html"), "<html>1</html>");
      const passRes = checkIndexHashMatch(tmp);
      expect(passRes.pass).toBe(true);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it("규칙 원문에 storeReviews match 가 들어가면 FAIL", () => {
    const validRules = `
      rules_version = '2';
      service cloud.firestore {
        match /databases/{database}/documents {
          match /{document=**} {
            allow read, write: if false;
          }
        }
      }
    `;
    expect(checkFirestoreStoreRulesContent(validRules).pass).toBe(true);

    const badRules = `
      rules_version = '2';
      service cloud.firestore {
        match /databases/{database}/documents {
          match /storeReviews/{id} {
            allow read: if true;
          }
          match /{document=**} {
            allow read, write: if false;
          }
        }
      }
    `;
    const res = checkFirestoreStoreRulesContent(badRules);
    expect(res.pass).toBe(false);
    expect(res.error).toContain("storeReviews");
  });

  it("배선 검사 함수 (checkWiring): 이름 하나 빼면 FAIL, 다 있으면 PASS", () => {
    expect(checkWiring(REQUIRED_GATE_NAMES).pass).toBe(true);

    const missingOne = REQUIRED_GATE_NAMES.slice(1);
    const failRes = checkWiring(missingOne);
    expect(failRes.pass).toBe(false);
    expect(failRes.error).toContain(REQUIRED_GATE_NAMES[0]);
  });

  it("runFullBuild: execSync 실패 시 pass false 이고 예외를 던지지 않음", () => {
    vi.mocked(execSync).mockImplementationOnce(() => {
      const err = new Error("Mocked build error");
      err.stderr = Buffer.from("Failed to compile client bundle");
      throw err;
    });

    let res;
    expect(() => {
      res = runFullBuild("/dummy/dir");
    }).not.toThrow();

    expect(res).toBeDefined();
    expect(res.pass).toBe(false);
    expect(res.name).toBe("전체 빌드 (npm run build)");
    expect(res.error).toContain("Failed to compile client bundle");
  });
});
