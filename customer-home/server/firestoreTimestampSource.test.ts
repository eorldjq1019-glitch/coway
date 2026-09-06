import { describe, it, expect, vi } from "vitest";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { Timestamp as AdminTimestamp } from "firebase-admin/firestore";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const { mockFirestore, getCapturedPayload, clearCapturedPayload } = vi.hoisted(() => {
  let captured: any = null;
  const updateMock = vi.fn().mockImplementation((payload: any) => {
    captured = payload;
    return Promise.resolve();
  });
  const mockDoc = {
    ref: { update: updateMock },
    data: () => ({}),
  };
  const mockQuery = {
    limit: vi.fn().mockReturnThis(),
    get: vi.fn().mockResolvedValue({
      empty: false,
      docs: [mockDoc],
    }),
  };
  const mockCollection = {
    where: vi.fn().mockReturnValue(mockQuery),
  };
  const mockFirestore = {
    collection: vi.fn().mockReturnValue(mockCollection),
  };
  return {
    mockFirestore,
    getCapturedPayload: () => captured,
    clearCapturedPayload: () => {
      captured = null;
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

  it("(b) userMfa.ts가 생성하는 mfa.updatedAt이 firebase-admin/firestore의 Timestamp instanceof를 통과한다", async () => {
    clearCapturedPayload();
    await saveUserMfaEnrollment("test-open-id", "mock-secret-key-12345", ["hash1", "hash2"]);
    const payload = getCapturedPayload();
    expect(payload).not.toBeNull();
    expect(payload.mfa).toBeDefined();
    expect(payload.mfa.updatedAt).toBeInstanceOf(AdminTimestamp);
    expect(payload.mfa.updatedAt instanceof AdminTimestamp).toBe(true);
  });

  it("(b-2) confirmUserMfa가 생성하는 mfa.updatedAt이 firebase-admin/firestore의 Timestamp instanceof를 통과한다", async () => {
    clearCapturedPayload();
    await confirmUserMfa("test-open-id");
    const payload = getCapturedPayload();
    expect(payload).not.toBeNull();
    expect(payload["mfa.updatedAt"]).toBeInstanceOf(AdminTimestamp);
    expect(payload["mfa.updatedAt"] instanceof AdminTimestamp).toBe(true);
  });
});
