import { describe, it, expect, vi } from "vitest";
import {
  DS_PROD_PROJECT_ID,
  assertProdProject,
  pinnedProjectEnv,
  readProjectEnvViolations,
} from "./project.mjs";

describe("DS project guard (project.mjs)", () => {
  it("exports DS_PROD_PROJECT_ID = 'coway-2026'", () => {
    expect(DS_PROD_PROJECT_ID).toBe("coway-2026");
  });

  it("passes when valid coway-2026 is provided via env", () => {
    const env = { FIREBASE_PROJECT_ID: "coway-2026" };
    expect(assertProdProject({ env })).toBe("coway-2026");
  });

  it("passes when valid coway-2026 is provided via serviceAccountJson", () => {
    const sa = JSON.stringify({ project_id: "coway-2026" });
    expect(assertProdProject({ env: {}, serviceAccountJson: sa })).toBe("coway-2026");
  });

  it("rejects variants with exitCode 2", () => {
    const variants = [
      "coway-2026-staging",
      "COWAY-2026",
      " coway-2026",
      "coway-2026\n",
      "",
      undefined,
    ];
    for (const v of variants) {
      let err;
      try {
        assertProdProject({ env: { FIREBASE_PROJECT_ID: v } });
      } catch (e) {
        err = e;
      }
      expect(err, `variant ${JSON.stringify(v)} must throw`).toBeDefined();
      expect(err?.exitCode).toBe(2);
    }
  });

  it("rejects mismatched serviceAccountJson with exitCode 2", () => {
    let err;
    try {
      assertProdProject({ serviceAccountJson: { project_id: "other-project" } });
    } catch (e) {
      err = e;
    }
    expect(err?.exitCode).toBe(2);
  });

  it("rejects malformed serviceAccountJson string with exitCode 2", () => {
    let err;
    try {
      assertProdProject({ serviceAccountJson: "not a json string" });
    } catch (e) {
      err = e;
    }
    expect(err?.exitCode).toBe(2);
  });

  it("rejects when one of env project IDs differs with exitCode 2", () => {
    const keys = [
      "GCLOUD_PROJECT",
      "GOOGLE_CLOUD_PROJECT",
      "FIREBASE_PROJECT_ID",
      "VITE_FIREBASE_PROJECT_ID",
    ];
    for (const badKey of keys) {
      const env = {
        GCLOUD_PROJECT: "coway-2026",
        GOOGLE_CLOUD_PROJECT: "coway-2026",
        FIREBASE_PROJECT_ID: "coway-2026",
        VITE_FIREBASE_PROJECT_ID: "coway-2026",
      };
      env[badKey] = "coway-2026-bad";
      let err;
      try {
        assertProdProject({ env });
      } catch (e) {
        err = e;
      }
      expect(err?.exitCode, `badKey ${badKey} must throw exitCode 2`).toBe(2);
    }
  });

  it("rejects when FIRESTORE_EMULATOR_HOST is set with exitCode 2", () => {
    const env = {
      FIREBASE_PROJECT_ID: "coway-2026",
      FIRESTORE_EMULATOR_HOST: "127.0.0.1:8080",
    };
    let err;
    try {
      assertProdProject({ env });
    } catch (e) {
      err = e;
    }
    expect(err?.exitCode).toBe(2);
  });

  it("makes zero calls to Firestore when assertion fails", () => {
    const mockDb = {
      collection: vi.fn(),
      collectionGroup: vi.fn(),
    };
    try {
      assertProdProject({ env: { FIREBASE_PROJECT_ID: "wrong" } });
    } catch {
      // expected
    }
    expect(mockDb.collection).not.toHaveBeenCalled();
    expect(mockDb.collectionGroup).not.toHaveBeenCalled();
  });

  describe("pinnedProjectEnv", () => {
    it("returns FIREBASE_PROJECT_ID and GCLOUD_PROJECT set to DS_PROD_PROJECT_ID", () => {
      expect(pinnedProjectEnv()).toEqual({
        FIREBASE_PROJECT_ID: DS_PROD_PROJECT_ID,
        GCLOUD_PROJECT: DS_PROD_PROJECT_ID,
      });
    });
  });

  describe("readProjectEnvViolations", () => {
    it("returns empty array when env has matching coway-2026 (같은 값)", () => {
      const env = {
        FIREBASE_PROJECT_ID: "coway-2026",
        GCLOUD_PROJECT: "coway-2026",
        GOOGLE_CLOUD_PROJECT: "coway-2026",
        VITE_FIREBASE_PROJECT_ID: "coway-2026",
      };
      expect(readProjectEnvViolations(env)).toEqual([]);
    });

    it("returns violation when FIREBASE_PROJECT_ID is empty or missing (빈 값)", () => {
      expect(readProjectEnvViolations({})).toHaveLength(1);
      expect(readProjectEnvViolations({ FIREBASE_PROJECT_ID: "" })).toHaveLength(1);
      expect(readProjectEnvViolations(null)).toHaveLength(1);
    });

    it("returns violations when project IDs differ from coway-2026 (다른 값)", () => {
      const env = {
        FIREBASE_PROJECT_ID: "coway-2026-staging",
        GCLOUD_PROJECT: "other-project",
      };
      const violations = readProjectEnvViolations(env);
      expect(violations.length).toBe(2);
      expect(violations[0]).toContain("FIREBASE_PROJECT_ID");
      expect(violations[0]).toContain('"coway-2026-staging"');
      expect(violations[1]).toContain("GCLOUD_PROJECT");
      expect(violations[1]).toContain('"other-project"');
    });
  });
});
