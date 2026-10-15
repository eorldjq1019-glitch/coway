import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { execSync } from "node:child_process";
import { checkAdminPathLeak } from "../check-admin-path-leak.mjs";
import { checkStoreKorean } from "../check-store-korean.mjs";
import { checkStoreForbiddenWords } from "../check-store-forbidden-words.mjs";
import { checkStoreImports } from "../check-store-imports.mjs";

export const REQUIRED_GATE_NAMES = [
  "전체 빌드 (npm run build)",
  "index 해시 일치",
  "관리자 주소 노출 0 (check-admin-path-leak)",
  "스토어 한글 하드코딩 0 (check-store-korean)",
  "스토어 금지어 0",
  "스토어 import 금지",
  "Firestore 규칙 — 상점 컬렉션 클라이언트 차단",
  "관리자 색 대비 검사 (check-admin-contrast)",
];

export function checkWiring(names) {
  const missing = REQUIRED_GATE_NAMES.filter((req) => !names.includes(req));
  if (missing.length > 0) {
    return {
      name: "게이트 배선 검사",
      pass: false,
      error: `누락된 게이트: ${missing.join(", ")}`,
    };
  }
  return { name: "게이트 배선 검사", pass: true };
}

export function runFullBuild(baseDir) {
  try {
    const isWin = process.platform === "win32";
    const npmCmd = isWin ? "npm.cmd" : "npm";
    execSync(`${npmCmd} run build`, {
      cwd: baseDir,
      stdio: "pipe",
      maxBuffer: 64 * 1024 * 1024,
    });
    return { name: "전체 빌드 (npm run build)", pass: true };
  } catch (err) {
    const stderr = err.stderr ? err.stderr.toString() : "";
    const stdout = err.stdout ? err.stdout.toString() : "";
    const combined = stderr || stdout || err.message || "";
    const tail = combined.slice(-1500);
    return {
      name: "전체 빌드 (npm run build)",
      pass: false,
      error: tail || "빌드 실패",
    };
  }
}

export function checkIndexHashMatch(baseDir) {
  const distIndex = path.join(baseDir, "dist", "index.html");
  const distPublicIndex = path.join(baseDir, "dist", "public", "index.html");
  if (!fs.existsSync(distIndex) || !fs.existsSync(distPublicIndex)) {
    return {
      name: "index 해시 일치",
      pass: false,
      error: "dist/index.html 또는 dist/public/index.html 부재",
    };
  }
  const h1 = crypto.createHash("sha256").update(fs.readFileSync(distIndex)).digest("hex");
  const h2 = crypto.createHash("sha256").update(fs.readFileSync(distPublicIndex)).digest("hex");
  if (h1 !== h2) {
    return {
      name: "index 해시 일치",
      pass: false,
      error: `해시 불일치: dist(${h1.slice(0, 8)}) != dist/public(${h2.slice(0, 8)})`,
    };
  }
  return { name: "index 해시 일치", pass: true };
}

export function checkFirestoreStoreGuard(baseDir) {
  const rulesPath = path.resolve(baseDir, "../firestore.rules");
  if (!fs.existsSync(rulesPath)) {
    return {
      name: "Firestore 규칙 — 상점 컬렉션 클라이언트 차단",
      pass: false,
      error: "firestore.rules 파일 부재",
    };
  }
  return checkFirestoreStoreRulesContent(fs.readFileSync(rulesPath, "utf-8"));
}

export function checkFirestoreStoreRulesContent(content) {
  const matchBlock = content.match(/match\s*\/\{document=\*\*\}[^{]*\{([^}]+)\}/);
  if (!matchBlock) {
    return {
      name: "Firestore 규칙 — 상점 컬렉션 클라이언트 차단",
      pass: false,
      error: "match /{document=**} 블록 없음",
    };
  }
  if (!/allow\s+read,\s*write\s*:\s*if\s+false/.test(matchBlock[1])) {
    return {
      name: "Firestore 규칙 — 상점 컬렉션 클라이언트 차단",
      pass: false,
      error: "match /{document=**} 블록에 allow read, write: if false 없음",
    };
  }
  const forbiddenMatch = content.match(/\b(storeCategories|storeBanners|storeReviews)\b/);
  if (forbiddenMatch) {
    return {
      name: "Firestore 규칙 — 상점 컬렉션 클라이언트 차단",
      pass: false,
      error: `클라이언트 접근 불가 상점 컬렉션 심볼 '${forbiddenMatch[1]}'이 firestore.rules 에 존재함`,
    };
  }
  return {
    name: "Firestore 규칙 — 상점 컬렉션 클라이언트 차단",
    pass: true,
  };
}

export async function runStoreGuard(baseDir) {
  const leakRes = checkAdminPathLeak({ baseDir });
  const adminLeakGate = leakRes.ok
    ? { name: "관리자 주소 노출 0 (check-admin-path-leak)", pass: true }
    : {
        name: "관리자 주소 노출 0 (check-admin-path-leak)",
        pass: false,
        error: leakRes.errors?.slice(0, 5).join("\n") || "관리자 주소 노출 발견",
      };

  const koreanRes = checkStoreKorean(path.join(baseDir, "client", "src", "store"));
  const koreanGate = koreanRes.pass
    ? { name: "스토어 한글 하드코딩 0 (check-store-korean)", pass: true }
    : {
        name: "스토어 한글 하드코딩 0 (check-store-korean)",
        pass: false,
        error:
          koreanRes.violations?.slice(0, 5).map((v) => `${v.file}:${v.line} -> ${v.matches?.join(", ")}`).join("\n") ||
          "스토어 한글 하드코딩 발견",
      };

  const forbiddenWordsRes = checkStoreForbiddenWords(baseDir);
  const forbiddenWordsGate = forbiddenWordsRes.pass
    ? { name: "스토어 금지어 0", pass: true }
    : {
        name: "스토어 금지어 0",
        pass: false,
        error: forbiddenWordsRes.errors?.slice(0, 5).join("\n") || "스토어 금지어 발견",
      };

  const storeImportsRes = checkStoreImports(baseDir);
  const storeImportsGate = storeImportsRes.pass
    ? { name: "스토어 import 금지", pass: true }
    : {
        name: "스토어 import 금지",
        pass: false,
        error: storeImportsRes.errors?.slice(0, 5).join("\n") || "금지된 import 발견",
      };

  const gates = [
    checkIndexHashMatch(baseDir),
    adminLeakGate,
    koreanGate,
    forbiddenWordsGate,
    storeImportsGate,
    checkFirestoreStoreGuard(baseDir),
  ];

  return {
    name: "새 고객 사이트 가드",
    gates,
  };
}
