import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function stripComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, "");
}

describe("FX-EXP1: 고객 데이터 엑셀 권한 및 단일화 정적 무결성 검증", () => {
  it("AdminKanbanCRM.tsx 에 text/csv, createObjectURL, \"manager\" 가 없고 AdminInboxExportButton 이 있음", () => {
    const filePath = path.resolve(__dirname, "../client/src/components/admin/AdminKanbanCRM.tsx");
    const source = fs.readFileSync(filePath, "utf-8");
    const code = stripComments(source);

    expect(code).not.toContain("text/csv");
    expect(code).not.toContain("createObjectURL");
    expect(code).not.toContain('"manager"');
    expect(code).toContain("AdminInboxExportButton");
  });

  it("AdminInboxExportButton.tsx 에 userRole !== \"president\" && userRole !== \"super_admin\" 가 있음", () => {
    const filePath = path.resolve(__dirname, "../client/src/components/admin/AdminInboxExportButton.tsx");
    const source = fs.readFileSync(filePath, "utf-8");
    const code = stripComments(source);

    expect(code).toContain('userRole !== "president" && userRole !== "super_admin"');
  });

  it("consultationsExport.ts 에 exportCsv: presidentProcedure 와 flagGuard(\"excel_data_export\") 가 있음", () => {
    const filePath = path.resolve(__dirname, "routers/consultationsExport.ts");
    const source = fs.readFileSync(filePath, "utf-8");
    const code = stripComments(source);

    expect(code).toContain("exportCsv: presidentProcedure");
    expect(code).toContain('flagGuard("excel_data_export")');
  });

  it("featureFlags.ts 의 excel_data_export description 에 지점장 이 없음", () => {
    const filePath = path.resolve(__dirname, "db/featureFlags.ts");
    const source = fs.readFileSync(filePath, "utf-8");

    // find excel_data_export entry block
    const match = source.match(/key:\s*"excel_data_export"[\s\S]*?description:\s*"([^"]+)"/);
    expect(match).not.toBeNull();
    const description = match ? match[1] : "";
    expect(description).not.toContain("지점장");
  });
});
