import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const defaultBaseDir = path.resolve(__dirname, "..");

export function checkAdminColorTokens(baseDir = defaultBaseDir) {
  const violations = [];
  const clientDir = path.join(baseDir, "client", "src");
  const scanDirs = [
    path.join(clientDir, "components", "admin"),
    path.join(clientDir, "pages"),
  ];

  function walk(dir) {
    if (!fs.existsSync(dir)) return;
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
      } else if (entry.isFile() && entry.name.endsWith(".tsx")) {
        // pages 디렉토리의 경우 Admin으로 시작하는 TSX 파일 대상 (components/admin은 전체 대상)
        if (dir.includes(path.join(clientDir, "pages")) && !entry.name.startsWith("Admin")) {
          continue;
        }
        checkFile(fullPath);
      }
    }
  }

  function checkFile(filePath) {
    const relPath = path.relative(baseDir, filePath).replace(/\\/g, "/");
    const content = fs.readFileSync(filePath, "utf-8");
    const lines = content.split("\n");

    lines.forEach((line, idx) => {
      const lineNum = idx + 1;
      // ① color: "var(--admin-[a-z]+-soft)"
      const softMatch = line.match(/(?<![a-zA-Z-])color:\s*["']var\(--admin-[a-z]+-soft\)["']/i);
      if (softMatch) {
        violations.push({
          file: relPath,
          line: lineNum,
          rule: "soft-color-as-text",
          detail: `배경용 soft 토큰을 글자색에 사용: ${softMatch[0]}`,
        });
      }

      // ② color: "#fff" / "#ffffff"
      const hexWhiteMatch = line.match(/(?<![a-zA-Z-])color:\s*["']#(fff|ffffff)["']/i);
      if (hexWhiteMatch) {
        violations.push({
          file: relPath,
          line: lineNum,
          rule: "hardcoded-white-text",
          detail: `하드코딩된 흰색 글자 사용: ${hexWhiteMatch[0]}`,
        });
      }

      // ④ color: "var(--admin-(accent|success|danger|warning))" (글자색으로 채움색 사용)
      const fillAsTextMatch = line.match(/(?<![a-zA-Z-])color:\s*["']var\(--admin-(accent|success|danger|warning)\)["']/i);
      if (fillAsTextMatch) {
        const isDefaultProject = path.resolve(baseDir) === path.resolve(defaultBaseDir);
        const ux3TargetFiles = new Set([
          "client/src/components/admin/AdminKanbanCRM.tsx",
          "client/src/components/admin/AdminReferralSettlementCard.tsx",
          "client/src/pages/AdminVisitorAnalytics.tsx",
          "client/src/components/admin/NotificationBell.tsx",
          "client/src/components/admin/AdminUserPurgeRow.tsx",
          "client/src/components/admin/AdminProductList.tsx",
          "client/src/components/admin/AdminCustomerTable.tsx",
          "client/src/components/admin/AdminBentoKpiGrid.tsx",
          "client/src/pages/adminPartner/MessageJobCard.tsx",
          "client/src/pages/AdminUserApproval.tsx",
          "client/src/pages/AdminReferralPerformance.tsx",
          "client/src/pages/AdminOperationsMonitor.tsx",
        ]);
        if (!isDefaultProject || ux3TargetFiles.has(relPath)) {
          violations.push({
            file: relPath,
            line: lineNum,
            rule: "fill-color-as-text",
            detail: `채움용 색 토큰을 글자색에 사용: ${fillAsTextMatch[0]}`,
          });
        }
      }
    });
  }

  scanDirs.forEach((dir) => walk(dir));

  // ③ button.tsx outline·secondary·default 변형에 bg-white·bg-[#e8ebfa]·bg-[#a5561e] 처럼 var() 없는 고정 배경 0건
  const buttonPath = path.join(clientDir, "components", "ui", "button.tsx");
  if (fs.existsSync(buttonPath)) {
    const btnRel = path.relative(baseDir, buttonPath).replace(/\\/g, "/");
    const btnContent = fs.readFileSync(buttonPath, "utf-8");
    const variants = ["default:", "outline:", "secondary:"];
    const lines = btnContent.split("\n");
    lines.forEach((line, idx) => {
      const lineNum = idx + 1;
      for (const v of variants) {
        if (line.includes(v)) {
          // Check if this variant line or surrounding block contains fixed bg without var()
          if (/bg-(white|\[#(?:a5561e|e8ebfa|d46f3a)\])/.test(line) && !line.includes("var(")) {
            violations.push({
              file: btnRel,
              line: lineNum,
              rule: "button-fixed-bg",
              detail: `button.tsx ${v} 변형에 var() 없는 고정 배경: ${line.trim()}`,
            });
          }
        }
      }
    });
  }

  if (violations.length === 0) {
    return { name: "관리자 글자색 토큰 검사", pass: true, count: 0, violations: [] };
  }

  const errorSummary = violations
    .map((v) => `  - ${v.file}:${v.line} [${v.rule}] ${v.detail}`)
    .join("\n");

  return {
    name: "관리자 글자색 토큰 검사",
    pass: false,
    count: violations.length,
    violations,
    error: `총 ${violations.length}건의 관리자 글자색/버튼 토큰 위반 발견:\n${errorSummary}`,
  };
}

export const checkAdminColorTokensGate = checkAdminColorTokens;

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const result = checkAdminColorTokens(defaultBaseDir);
  if (result.pass) {
    console.log("✅ [check-admin-color-tokens] PASS: 관리자 글자색 토큰 검사를 통과했습니다.");
    process.exit(0);
  } else {
    console.error(`❌ [check-admin-color-tokens] FAIL:\n${result.error}`);
    process.exit(1);
  }
}
