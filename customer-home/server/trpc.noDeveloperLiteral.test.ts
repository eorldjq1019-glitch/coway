import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function stripComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, "");
}

describe("HOTFIX9-D0: server/_core/trpc.ts literal and call guard", () => {
  it("server/_core/trpc.ts has 0 normalizeRole( calls outside comments", () => {
    const trpcPath = path.resolve(__dirname, "_core/trpc.ts");
    const source = fs.readFileSync(trpcPath, "utf-8");
    const code = stripComments(source);

    // normalizeRole( 호출 0건 단언
    expect(code).not.toMatch(/normalizeRole\s*\(/);
  });

  it("server/_core/trpc.ts has 0 developer literals (quotes or concatenated) outside comments", () => {
    const trpcPath = path.resolve(__dirname, "_core/trpc.ts");
    const source = fs.readFileSync(trpcPath, "utf-8");
    const code = stripComments(source);

    // identifier developerProcedure is allowed as procedure export
    const codeWithoutExport = code.replace(/\bdeveloperProcedure\b/g, "");

    // developer라는 부분 문자열(따옴표 유무·연결 무관) 주석 밖 0건 단언
    const collapsed = codeWithoutExport.replace(/['"`\s+]/g, "");
    expect(collapsed).not.toContain("developer");
  });
});
