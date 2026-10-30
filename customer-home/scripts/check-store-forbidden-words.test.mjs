import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { checkStoreForbiddenWords } from "./check-store-forbidden-words.mjs";

describe("checkStoreForbiddenWords", () => {
  it("임시 폴더에 금지어(파트너스) 넣으면 FAIL", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "store-forbidden-test-"));
    try {
      const storeDir = path.join(tmp, "client/src/store");
      fs.mkdirSync(storeDir, { recursive: true });
      fs.writeFileSync(path.join(storeDir, "bad.tsx"), "export const text = '파트너스 모집';\n");

      const res = checkStoreForbiddenWords(tmp);
      expect(res.pass).toBe(false);
      expect(res.errors.some((e) => e.includes("파트너스"))).toBe(true);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it("금지어 없으면 PASS, '세컨드잡'은 통과", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "store-forbidden-test-"));
    try {
      const storeDir = path.join(tmp, "client/src/store");
      fs.mkdirSync(storeDir, { recursive: true });
      fs.writeFileSync(path.join(storeDir, "ok.tsx"), "export const text = '세컨드잡 플래너 지원';\n");

      const res = checkStoreForbiddenWords(tmp);
      expect(res.pass).toBe(true);
      expect(res.errors).toHaveLength(0);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it("시험 파일 안 금지어는 무시", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "store-forbidden-test-"));
    try {
      const storeDir = path.join(tmp, "client/src/store");
      fs.mkdirSync(storeDir, { recursive: true });
      fs.writeFileSync(path.join(storeDir, "some.test.tsx"), "const forbidden = '공식 파트너';\n");

      const res = checkStoreForbiddenWords(tmp);
      expect(res.pass).toBe(true);
      expect(res.errors).toHaveLength(0);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it("임시 폴더 store 파일에 '코웨이 공식 파트너' 넣으면 FAIL", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "store-forbidden-test-"));
    try {
      const storeDir = path.join(tmp, "client/src/store");
      fs.mkdirSync(storeDir, { recursive: true });
      fs.writeFileSync(path.join(storeDir, "partner.tsx"), "export const text = '코웨이 공식 파트너';\n");

      const res = checkStoreForbiddenWords(tmp);
      expect(res.pass).toBe(false);
      expect(res.errors.some((e) => e.includes("공식 파트너"))).toBe(true);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it("공식 파트너 공백 변형(공식파트너, 2칸, 탭, 전각 공백) 모두 FAIL", () => {
    const variants = ["공식파트너", "공식 파트너", "공식  파트너", "공식\t파트너", "공식　파트너"];
    for (const v of variants) {
      const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "store-forbidden-variant-"));
      try {
        const storeDir = path.join(tmp, "client/src/store");
        fs.mkdirSync(storeDir, { recursive: true });
        fs.writeFileSync(path.join(storeDir, "v.tsx"), `export const text = '${v}';\n`);

        const res = checkStoreForbiddenWords(tmp);
        expect(res.pass, `variant '${v}' must fail`).toBe(false);
        expect(res.errors.length).toBeGreaterThan(0);
      } finally {
        fs.rmSync(tmp, { recursive: true, force: true });
      }
    }
  });

  it("'코웨이 공식대리점'은 FAIL", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "store-forbidden-test-"));
    try {
      const storeDir = path.join(tmp, "client/src/store");
      fs.mkdirSync(storeDir, { recursive: true });
      fs.writeFileSync(path.join(storeDir, "agency.tsx"), "export const text = '코웨이 공식대리점';\n");

      const res = checkStoreForbiddenWords(tmp);
      expect(res.pass).toBe(false);
      expect(res.errors.length).toBeGreaterThan(0);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it("공식대리점 공백 변형(공식 대리점·전각 공백)도 FAIL", () => {
    const variants = ["공식 대리점", "공식　대리점", "공식  대리점"];
    for (const v of variants) {
      const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "store-forbidden-agency-"));
      try {
        const storeDir = path.join(tmp, "client/src/store");
        fs.mkdirSync(storeDir, { recursive: true });
        fs.writeFileSync(path.join(storeDir, "agency_var.tsx"), `export const text = '${v}';\n`);

        const res = checkStoreForbiddenWords(tmp);
        expect(res.pass, `variant '${v}' must fail`).toBe(false);
        expect(res.errors.length).toBeGreaterThan(0);
      } finally {
        fs.rmSync(tmp, { recursive: true, force: true });
      }
    }
  });
});
