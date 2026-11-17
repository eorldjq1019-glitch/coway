import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import child_process from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const customerHomeDir = path.resolve(__dirname, "..");
const serverDir = path.resolve(__dirname);

function getTsFiles(dir: string): string[] {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    if (entry.name === "node_modules") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...getTsFiles(full));
    } else if (entry.isFile() && entry.name.endsWith(".ts") && !entry.name.endsWith(".test.ts")) {
      files.push(full);
    }
  }
  return files;
}

function collectStaticFirebaseAdminModules(serverRoot: string): string[] {
  const files = getTsFiles(serverRoot);
  const modules = new Set<string>();

  for (const file of files) {
    const content = fs.readFileSync(file, "utf8");
    const lines = content.split(/\r?\n/);
    for (const line of lines) {
      const trimmed = line.trimStart();
      if (trimmed.startsWith("import ") && !trimmed.startsWith("import type ")) {
        const matches = trimmed.matchAll(/from\s+["'](firebase-admin\/[^"'\s;]+)["']/g);
        for (const match of matches) {
          modules.add(match[1]);
        }
      }
    }
  }

  return Array.from(modules).sort();
}

describe("startupNoRequireEsm", () => {
  it("S1 서버가 정적으로 불러오는 firebase-admin 하위 모듈은 ESM require 없이도 불러와진다", () => {
    const modules = collectStaticFirebaseAdminModules(serverDir);
    expect(modules.length).toBeGreaterThan(0);

    for (const name of modules) {
      const res = child_process.spawnSync(
        process.execPath,
        ["--no-experimental-require-module", "-e", `require('${name}')`],
        {
          cwd: customerHomeDir,
          encoding: "utf8",
          timeout: 20000,
        }
      );

      const failMsg = `[${name}] failed (status=${res.status}): ${(res.stderr || "").slice(0, 300)}`;
      expect(res.status, failMsg).toBe(0);
      expect(res.stderr || "", failMsg).not.toContain("ERR_REQUIRE_ESM");
    }
  });
});
