import { describe, it, expect, vi } from "vitest";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { Timestamp as AdminTimestamp } from "firebase-admin/firestore";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const { mockFirestore, getCapturedPayload, clearCapturedPayload, setActiveExists } = vi.hoisted(() => {
  let captured: any = null;
  let activeExists = false;
  const updateMock = vi.fn().mockImplementation((payload: any) => {
    captured = payload;
    return Promise.resolve();
  });
  const mockDoc = {
    ref: { update: updateMock },
    data: () => ({}),
    exists: false,
  };
  const mockQuery = {
    _isQuery: true,
    limit: vi.fn().mockReturnThis(),
    get: vi.fn().mockResolvedValue({
      empty: false,
      docs: [mockDoc],
    }),
  };
  const mockDocRef = (path: string) => ({
    path,
    get: vi.fn().mockImplementation(() => {
      if (path.includes("authSecrets") && activeExists) {
        return Promise.resolve({
          exists: true,
          data: () => ({ active: { secretEnc: { cipherText: "c", iv: "i", authTag: "a" }, backupCodeHashes: ["h"] } }),
        });
      }
      return Promise.resolve({ exists: false, data: () => ({}) });
    }),
    set: vi.fn().mockImplementation((p: any) => { captured = p; activeExists = true; return Promise.resolve(); }),
    update: updateMock,
  });
  const mockCollection = (col: string) => ({
    where: vi.fn().mockReturnValue(mockQuery),
    doc: vi.fn().mockImplementation((id: string) => mockDocRef(`${col}/${id}`)),
  });
  const tx = {
    get: vi.fn().mockImplementation((t: any) => {
      if (t === mockQuery || t?._isQuery) return Promise.resolve({ empty: false, docs: [mockDoc] });
      if (t?.path?.includes("authSecrets") && activeExists) {
        return Promise.resolve({
          exists: true,
          data: () => ({ active: { secretEnc: { cipherText: "c", iv: "i", authTag: "a" }, backupCodeHashes: ["h"] } }),
        });
      }
      return Promise.resolve({ exists: false, data: () => ({}) });
    }),
    set: vi.fn().mockImplementation((_ref: any, p: any) => { captured = p; activeExists = true; }),
    update: vi.fn().mockImplementation((_ref: any, p: any) => { captured = p; }),
  };
  const mockFirestore = {
    collection: vi.fn().mockImplementation((col: string) => mockCollection(col)),
    runTransaction: vi.fn(async (cb: any) => cb(tx)),
  };
  return {
    mockFirestore,
    getCapturedPayload: () => captured,
    clearCapturedPayload: () => {
      captured = null;
    },
    setActiveExists: (val: boolean) => {
      activeExists = val;
    },
  };
});

vi.mock("./_core/firestore.js", () => ({
  firestore: mockFirestore,
}));

vi.mock("./_core/env.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./_core/env.js")>();
  return {
    ...actual,
    isTest: () => false,
    ENV: {
      ...actual.ENV,
      sensitiveEnvelopeKey:
        actual.ENV.sensitiveEnvelopeKey || "test-only-sensitive-envelope-key-32chars-min",
    },
  };
});

import { saveUserMfaEnrollment, confirmUserMfa } from "./db/userMfa.js";

describe("Firestore Timestamp Source & Instance Integrity", () => {
  it("(a) server/**/*.ts 소스에 from '@google-cloud/firestore' 0건이어야 한다", () => {
    const serverDir = path.resolve(__dirname, ".");
    const violations: string[] = [];

    function scanDir(dir: string) {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const fullPath = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          if (entry.name === "node_modules" || entry.name.startsWith(".")) continue;
          scanDir(fullPath);
        } else if (entry.isFile() && entry.name.endsWith(".ts")) {
          if (/\.(test|spec)\.ts$/i.test(entry.name)) continue;
          const content = fs.readFileSync(fullPath, "utf-8");
          if (/from\s+["']@google-cloud\/firestore["']/.test(content)) {
            violations.push(path.relative(serverDir, fullPath).replace(/\\/g, "/"));
          }
        }
      }
    }

    scanDir(serverDir);
    expect(violations).toEqual([]);
  });

  it("(b) authSecrets 쓰기가 생성하는 updatedAt이 firebase-admin/firestore의 Timestamp instanceof를 통과한다", async () => {
    setActiveExists(false);
    clearCapturedPayload();
    await saveUserMfaEnrollment("test-open-id", "mock-secret-key-12345", ["hash1", "hash2"]);
    const payload = getCapturedPayload();
    expect(payload).not.toBeNull();
    expect(payload.updatedAt).toBeInstanceOf(AdminTimestamp);
    expect(payload.updatedAt instanceof AdminTimestamp).toBe(true);
  });

  it("(b-2) confirmUserMfa/updateActiveSlotAtomic이 생성하는 updatedAt이 firebase-admin/firestore의 Timestamp instanceof를 통과한다", async () => {
    setActiveExists(true);
    clearCapturedPayload();
    await confirmUserMfa("test-open-id");
    const payload = getCapturedPayload();
    expect(payload).not.toBeNull();
    expect(payload.updatedAt).toBeInstanceOf(AdminTimestamp);
    expect(payload.updatedAt instanceof AdminTimestamp).toBe(true);
  });
});
