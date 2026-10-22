import { describe, it, expect, vi, beforeEach } from "vitest";
import { parseArgs, validateEnvironment, runMigration } from "./migrate-auth-secrets.mjs";

describe("migrate-auth-secrets CLI and logic tests", () => {
  const origEmulator = process.env.FIRESTORE_EMULATOR_HOST;

  beforeEach(() => {
    process.env.FIRESTORE_EMULATOR_HOST = origEmulator;
  });

  it("(1) parseArgs defaults to dry-run (apply: false) and parses --apply / --silent", () => {
    expect(parseArgs([])).toEqual({ apply: false, silent: false });
    expect(parseArgs(["--apply"])).toEqual({ apply: true, silent: false });
    expect(parseArgs(["--apply", "--silent"])).toEqual({ apply: true, silent: true });
  });

  it("(2) validateEnvironment rejects --apply when FIRESTORE_EMULATOR_HOST is absent", () => {
    delete process.env.FIRESTORE_EMULATOR_HOST;
    expect(() => validateEnvironment(false)).not.toThrow();
    expect(() => validateEnvironment(true)).toThrow(/에뮬레이터 환경/);
  });

  it("(3) dry-run does not write to DB and logs counts without leaking secret values", async () => {
    const mockUsers = [
      { id: "u1", data: () => ({ openId: "u1", mfa: { enabled: true, secretEnc: { cipherText: "SECRET_CIPHER_111", iv: "iv1", authTag: "at1" }, backupCodeHashes: ["HASH_AAA"] } }) },
      { id: "u2", data: () => ({ openId: "u2", mfa: null }) },
    ];
    const mockDb = {
      collection: (col) => ({
        get: async () => ({ docs: col === "users" ? mockUsers : [], size: col === "users" ? mockUsers.length : 0 }),
        doc: (id) => ({
          get: async () => ({ exists: false, data: () => null }),
        }),
      }),
      runTransaction: vi.fn(),
    };

    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
    const stats = await runMigration({ apply: false, db: mockDb });
    expect(mockDb.runTransaction).not.toHaveBeenCalled();
    expect(stats.toMigrate).toBe(1);
    expect(stats.migrated).toBe(0);

    const logged = logSpy.mock.calls.flat().join(" ");
    expect(logged).not.toContain("SECRET_CIPHER_111");
    expect(logged).not.toContain("HASH_AAA");
    expect(logged).not.toContain("secretEnc");
    expect(logged).not.toContain("backupCodeHashes");
    logSpy.mockRestore();
  });

  it("(4) apply mode executes atomic migration and is idempotent on rerun", async () => {
    process.env.FIRESTORE_EMULATOR_HOST = "127.0.0.1:8080";
    const store = new Map();
    store.set("users/u1", { openId: "u1", mfa: { enabled: true, secretEnc: { cipherText: "sec1", iv: "iv1", authTag: "tag1" }, backupCodeHashes: ["h1"] } });

    const makeDb = () => ({
      collection: (col) => ({
        get: async () => {
          const docs = [];
          for (const [k, v] of store.entries()) {
            if (k.startsWith(`${col}/`)) docs.push({ id: k.split("/")[1], ref: { path: k }, data: () => v });
          }
          return { docs, size: docs.length };
        },
        doc: (id) => {
          const path = `${col}/${id}`;
          return {
            id,
            path,
            get: async () => ({ exists: store.has(path), data: () => store.get(path) || null }),
          };
        },
      }),
      runTransaction: async (cb) => {
        const tx = {
          get: async (ref) => {
            const path = ref.path;
            return { exists: store.has(path), data: () => store.get(path) || null };
          },
          set: (ref, data) => { store.set(ref.path, data); },
          update: (ref, patch) => {
            const cur = { ...(store.get(ref.path) || {}) };
            for (const [k, v] of Object.entries(patch)) {
              if (v && typeof v === "object" && v.constructor?.name?.includes("Delete")) delete cur[k];
              else cur[k] = v;
            }
            store.set(ref.path, cur);
          },
        };
        return cb(tx);
      },
    });

    const db = makeDb();
    const stats1 = await runMigration({ apply: true, silent: true, db });
    expect(stats1.toMigrate).toBe(1);
    expect(stats1.migrated).toBe(1);

    const migratedSecret = store.get("authSecrets/u1");
    expect(migratedSecret.active).toBeDefined();
    expect(migratedSecret.pending).toBeNull();
    const updatedUser = store.get("users/u1");
    expect(updatedUser.mfa).toBeUndefined();
    expect(updatedUser.mfaEnabled).toBe(true);

    const stats2 = await runMigration({ apply: true, silent: true, db });
    expect(stats2.toMigrate).toBe(0);
    expect(stats2.migrated).toBe(0);
    expect(stats2.alreadyMigrated).toBe(1);
  });

  it("(5) reject invalid format (NaN counter, empty cipherText, enabled:'true') with 0 writes", async () => {
    process.env.FIRESTORE_EMULATOR_HOST = "127.0.0.1:8080";
    const invalidCases = [
      { id: "u_nan", mfa: { enabled: true, secretEnc: { cipherText: "c1", iv: "iv1", authTag: "t1" }, backupCodeHashes: ["h1"], lastTotpCounter: NaN } },
      { id: "u_empty", mfa: { enabled: true, secretEnc: { cipherText: "  ", iv: "iv1", authTag: "t1" }, backupCodeHashes: ["h1"] } },
      { id: "u_str", mfa: { enabled: "true", secretEnc: { cipherText: "c1", iv: "iv1", authTag: "t1" }, backupCodeHashes: ["h1"] } },
    ];

    for (const testCase of invalidCases) {
      const store = new Map();
      store.set(`users/${testCase.id}`, { openId: testCase.id, mfa: testCase.mfa });

      const db = {
        collection: (col) => ({
          get: async () => {
            const docs = [];
            for (const [k, v] of store.entries()) {
              if (k.startsWith(`${col}/`)) docs.push({ id: k.split("/")[1], ref: { path: k }, data: () => v });
            }
            return { docs, size: docs.length };
          },
          doc: (id) => ({
            id, path: `${col}/${id}`,
            get: async () => ({ exists: store.has(`${col}/${id}`), data: () => store.get(`${col}/${id}`) || null }),
          }),
        }),
        runTransaction: async (cb) => {
          const tx = {
            get: async (ref) => ({ exists: store.has(ref.path), data: () => store.get(ref.path) || null }),
            set: (ref, data) => { store.set(ref.path, data); },
            update: (ref, patch) => { store.set(ref.path, { ...(store.get(ref.path) || {}), ...patch }); },
          };
          return cb(tx);
        },
      };

      const stats = await runMigration({ apply: true, silent: true, db });
      expect(stats.formatErrors).toBe(1);
      expect(stats.migrated).toBe(0);
      expect(store.has(`authSecrets/${testCase.id}`)).toBe(false);
      expect(store.get(`users/${testCase.id}`).mfa).toBeDefined();
    }
  });
});
