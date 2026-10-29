import { describe, it, expect, vi } from "vitest";
import { planSeed, runSeed, DEFAULT_CONTROL_RECORD } from "./seed-control.mjs";
import { parseControl } from "../../server/ds/control.js";

describe("seed-control", () => {
  it("(a) both null -> action: create, record: DEFAULT, and parseControl(DEFAULT) is valid", () => {
    const result = planSeed({ fsRaw: null, pgRaw: null });
    expect(result.action).toBe("create");
    expect(result.record).toEqual(DEFAULT_CONTROL_RECORD);
    expect(DEFAULT_CONTROL_RECORD).toEqual({
      n: 1,
      primary: "firestore",
      open: true,
      frozenAtUs: null,
      protocol: 1,
      rehearsal: null,
      switching: false,
    });
    expect(parseControl(result.record)).not.toBeNull();
  });

  it("(b) fsRaw null, pgRaw valid with primary firestore -> action: create, record deep equals pgRaw", () => {
    const pgRecord = {
      n: 3,
      primary: "firestore",
      open: true,
      frozenAtUs: null,
      protocol: 1,
      rehearsal: null,
      switching: false,
    };
    const result = planSeed({ fsRaw: null, pgRaw: pgRecord });
    expect(result.action).toBe("create");
    expect(result.record).toEqual(pgRecord);
    expect(result.record).not.toBe(pgRecord); // distinct copy
  });

  it("(c) fsRaw already valid -> action: skip, writes 0", () => {
    const validFs = {
      n: 1,
      primary: "firestore",
      open: true,
      frozenAtUs: null,
      protocol: 1,
      rehearsal: null,
      switching: false,
    };
    const result = planSeed({ fsRaw: validFs, pgRaw: null });
    expect(result.action).toBe("skip");
    expect(result.record).toBeUndefined();
  });

  it("(d) fsRaw exists but invalid (parseControl null) -> action: abort with format reason", () => {
    const invalidFs = {
      n: 1,
      unknownKey: "broken",
    };
    const result = planSeed({ fsRaw: invalidFs, pgRaw: null });
    expect(result.action).toBe("abort");
    expect(result.reason).toBeDefined();
    expect(result.reason).toContain("형식");
  });

  it("(e) pgRaw has primary supabase -> action: abort, writes 0", () => {
    const pgRecord = {
      n: 1,
      primary: "supabase",
      open: true,
      frozenAtUs: null,
      protocol: 1,
      rehearsal: null,
      switching: false,
    };
    const result = planSeed({ fsRaw: null, pgRaw: pgRecord });
    expect(result.action).toBe("abort");
  });

  it("(f) runSeed fake reader/writer handling for preview and apply", async () => {
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    try {
      // 1. apply=false: dry-run, create 0 calls, output includes "미리보기"
      const fakeWriterPreview = { create: vi.fn() };
      const fakeReaderPreview = {
        readFs: vi.fn().mockResolvedValue(null),
        readPg: vi.fn().mockResolvedValue(null),
      };

      const resPreview = await runSeed({
        reader: fakeReaderPreview,
        writer: fakeWriterPreview,
        apply: false,
      });
      expect(fakeWriterPreview.create).toHaveBeenCalledTimes(0);
      expect(resPreview.exitCode).toBe(0);
      const allLogs = logSpy.mock.calls.map((c) => c.join(" ")).join("\n");
      expect(allLogs).toContain("미리보기");

      // 2. apply=true + create success + reread valid: writer.create 1 call, output includes "완료"
      logSpy.mockClear();
      let storedFs = null;
      const fakeWriterApply = {
        create: vi.fn().mockImplementation(async (rec) => {
          storedFs = rec;
        }),
      };
      const fakeReaderApply = {
        readFs: vi.fn().mockImplementation(async () => storedFs),
        readPg: vi.fn().mockResolvedValue(null),
      };

      const resApply = await runSeed({
        reader: fakeReaderApply,
        writer: fakeWriterApply,
        apply: true,
      });
      expect(fakeWriterApply.create).toHaveBeenCalledTimes(1);
      expect(resApply.exitCode).toBe(0);
      const applyLogs = logSpy.mock.calls.map((c) => c.join(" ")).join("\n");
      expect(applyLogs).toContain("완료");

      // 3. apply=true + reread null: exitCode 1
      logSpy.mockClear();
      const fakeWriterFail = { create: vi.fn().mockResolvedValue() };
      const fakeReaderFail = {
        readFs: vi.fn().mockResolvedValue(null), // returns null even after create
        readPg: vi.fn().mockResolvedValue(null),
      };

      const resFail = await runSeed({
        reader: fakeReaderFail,
        writer: fakeWriterFail,
        apply: true,
      });
      expect(resFail.exitCode).toBe(1);
    } finally {
      logSpy.mockRestore();
      errSpy.mockRestore();
    }
  });

  it("(g) seed-control.mjs source file contains no '--project' string", async () => {
    const fs = await import("node:fs");
    const path = await import("node:path");
    const scriptPath = path.resolve(import.meta.dirname, "seed-control.mjs");
    const content = fs.readFileSync(scriptPath, "utf8");
    expect(content.includes("--project")).toBe(false);
  });
});
