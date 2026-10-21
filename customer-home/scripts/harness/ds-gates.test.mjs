import { describe, it, expect } from "vitest";
import path from "node:path";
import os from "node:os";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { runDsGates } from "./ds-gates.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const baseDir = path.resolve(__dirname, "../..");

describe("DS gate loader (ds-gates.mjs)", () => {
  it("fails if gates directory does not exist", async () => {
    const nonExistent = path.join(os.tmpdir(), `non-existent-ds-gates-${Date.now()}`);
    const results = await runDsGates(baseDir, nonExistent);
    expect(results.length).toBe(1);
    expect(results[0].pass).toBe(false);
    expect(results[0].error).toMatch(/Directory not found/);
  });

  it("loads gates in alphabetical order, handling pass and errors as fail gates", async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "ds-gates-test-"));
    try {
      // 01-pass.gate.mjs
      fs.writeFileSync(
        path.join(tmpDir, "01-pass.gate.mjs"),
        `export const name = "Gate 01 Pass";\nexport async function run() { return { pass: true }; }`
      );
      // 02-no-run.gate.mjs
      fs.writeFileSync(
        path.join(tmpDir, "02-no-run.gate.mjs"),
        `export const name = "Gate 02 No Run";`
      );
      // 03-throw.gate.mjs
      fs.writeFileSync(
        path.join(tmpDir, "03-throw.gate.mjs"),
        `throw new Error("Syntax or runtime load error in gate 03");`
      );

      const results = await runDsGates(baseDir, tmpDir);
      expect(results.length).toBe(3);

      expect(results[0].name).toBe("Gate 01 Pass");
      expect(results[0].pass).toBe(true);

      expect(results[1].pass).toBe(false);
      expect(results[1].error).toMatch(/02-no-run\.gate\.mjs/);

      expect(results[2].pass).toBe(false);
      expect(results[2].error).toMatch(/03-throw\.gate\.mjs/);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("fails when two gates share the same name", async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "ds-gates-dup-"));
    try {
      fs.writeFileSync(
        path.join(tmpDir, "a.gate.mjs"),
        `export const name = "Duplicate Gate Name";\nexport async function run() { return { pass: true }; }`
      );
      fs.writeFileSync(
        path.join(tmpDir, "b.gate.mjs"),
        `export const name = "Duplicate Gate Name";\nexport async function run() { return { pass: true }; }`
      );

      const results = await runDsGates(baseDir, tmpDir);
      expect(results.length).toBe(2);
      expect(results[0].pass).toBe(true);
      expect(results[1].pass).toBe(false);
      expect(results[1].error).toMatch(/Duplicate gate name/);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("passes for real ds-policy.gate.mjs in repo", async () => {
    const results = await runDsGates(baseDir);
    expect(results.length).toBeGreaterThanOrEqual(1);
    const policyGate = results.find((g) => g.name.includes("ds-policy"));
    expect(policyGate).toBeDefined();
    expect(policyGate?.pass).toBe(true);
  });
});
