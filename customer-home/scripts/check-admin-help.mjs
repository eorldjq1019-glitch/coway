import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { computeFilesHash } from "./admin-help-hash.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const defaultBaseDir = path.resolve(__dirname, "..");

const LONG_ENGLISH_REGEX = /[A-Za-z]{12,}/;

export function extractNavRoutesFromAccordion(content) {
  const routes = [];
  const lines = content.split("\n");
  for (const line of lines) {
    if (line.includes("href:") && line.includes("ADMIN_BASE")) {
      routes.push("/");
    } else {
      const match = line.match(/href:\s*adminPath\(\s*["']([^"']*)["']\s*\)/);
      if (match) {
        routes.push(match[1]);
      }
    }
  }
  const uniqueRoutes = [...new Set(routes)];
  if (uniqueRoutes.length !== 23) {
    throw new Error(`메뉴 경로 추출 실패: ${uniqueRoutes.length}개`);
  }
  return uniqueRoutes;
}

export function scanTsxHelpIds(dirPath) {
  const helpIds = new Set();
  function walk(currentDir) {
    if (!fs.existsSync(currentDir)) return;
    const entries = fs.readdirSync(currentDir, { withFileTypes: true });
    for (const ent of entries) {
      const full = path.join(currentDir, ent.name);
      if (ent.isDirectory()) {
        walk(full);
      } else if (ent.isFile() && ent.name.endsWith(".tsx")) {
        const text = fs.readFileSync(full, "utf-8");
        // Exclude definition component HelpHint.tsx itself from collecting its own prop declaration
        if (ent.name === "HelpHint.tsx") continue;
        const matches = text.matchAll(/\bhelpId=["']([^"']+)["']/g);
        for (const m of matches) {
          helpIds.add(m[1]);
        }
      }
    }
  }
  walk(dirPath);
  return helpIds;
}

export function judgeAdminHelp({
  screens,
  helpComplete = false,
  actions,
  navRoutes,
  fileReader,
  tsxHelpIds = new Set(),
}) {
  const errors = [];

  // (a) SCREEN_HELP의 모든 키가 NAV_GROUPS href에 있음
  const screenKeys = Object.keys(screens || {});
  for (const route of screenKeys) {
    if (!navRoutes.includes(route)) {
      errors.push(`존재하지 않는 화면 경로 키: ${route}`);
    }
  }

  // (b) HELP_COMPLETE가 true면 NAV 23경로 전부 SCREEN_HELP에 있음
  if (helpComplete) {
    for (const r of navRoutes) {
      if (!screens || !screens[r]) {
        errors.push(`HELP_COMPLETE가 true이나 도움말 누락된 경로: ${r}`);
      }
    }
  }

  // (c), (d) screens 항목 검사
  for (const [route, item] of Object.entries(screens || {})) {
    if (!item.summary || !item.summary.trim()) {
      errors.push(`화면 summary 비어 있음: ${route}`);
    } else if (LONG_ENGLISH_REGEX.test(item.summary)) {
      errors.push(`화면 summary에 12자 이상 연속 영문 포함: ${route}`);
    }

    if (!Array.isArray(item.tasks) || item.tasks.length === 0) {
      errors.push(`화면 tasks 1개 이상 필수: ${route}`);
    } else {
      for (const t of item.tasks) {
        if (!t.text || !t.text.trim()) {
          errors.push(`화면 task 텍스트 비어 있음: ${route}`);
        } else if (LONG_ENGLISH_REGEX.test(t.text)) {
          errors.push(`화면 task에 12자 이상 연속 영문 포함: ${route}`);
        }
      }
    }

    if (item.cautions) {
      for (const c of item.cautions) {
        if (c.text && LONG_ENGLISH_REGEX.test(c.text)) {
          errors.push(`화면 caution에 12자 이상 연속 영문 포함: ${route}`);
        }
      }
    }

    if (!Array.isArray(item.sourceFiles) || item.sourceFiles.length === 0) {
      errors.push(`화면 sourceFiles 1개 이상 필수: ${route}`);
    } else {
      let filesExist = true;
      for (const sf of item.sourceFiles) {
        try {
          fileReader(sf);
        } catch {
          filesExist = false;
          errors.push(`화면 sourceFile 존재하지 않음: ${route} -> ${sf}`);
        }
      }
      if (filesExist) {
        const computedHash = computeFilesHash(item.sourceFiles, undefined, fileReader);
        if (computedHash !== item.sourceHash) {
          errors.push(
            `도움말 낡음: ${route} — ${item.sourceFiles.join(", ")} 이 바뀌었습니다. 화면을 확인하고 문구를 고친 뒤 node scripts/admin-help-hash.mjs ${route} 로 나온 값으로 sourceHash·reviewedAt 갱신`
          );
        }
      }
    }
  }

  // (c), (d) actions 항목 검사
  const actionKeys = Object.keys(actions || {});
  for (const [id, item] of Object.entries(actions || {})) {
    if (!item.title || !item.title.trim()) {
      errors.push(`액션 title 비어 있음: ${id}`);
    } else if (LONG_ENGLISH_REGEX.test(item.title)) {
      errors.push(`액션 title에 12자 이상 연속 영문 포함: ${id}`);
    }

    if (!item.result || !item.result.trim()) {
      errors.push(`액션 result 비어 있음: ${id}`);
    } else if (LONG_ENGLISH_REGEX.test(item.result)) {
      errors.push(`액션 result에 12자 이상 연속 영문 포함: ${id}`);
    }

    if (typeof item.reversible !== "boolean") {
      errors.push(`액션 reversible 불리언 필수: ${id}`);
    }

    if (!Array.isArray(item.sourceFiles) || item.sourceFiles.length === 0) {
      errors.push(`액션 sourceFiles 1개 이상 필수: ${id}`);
    } else {
      let filesExist = true;
      for (const sf of item.sourceFiles) {
        try {
          fileReader(sf);
        } catch {
          filesExist = false;
          errors.push(`액션 sourceFile 존재하지 않음: ${id} -> ${sf}`);
        }
      }
      if (filesExist) {
        const computedHash = computeFilesHash(item.sourceFiles, undefined, fileReader);
        if (computedHash !== item.sourceHash) {
          errors.push(
            `도움말 낡음: ${id} — ${item.sourceFiles.join(", ")} 이 바뀌었습니다. 화면을 확인하고 문구를 고친 뒤 node scripts/admin-help-hash.mjs ${id} 로 나온 값으로 sourceHash·reviewedAt 갱신`
          );
        }
      }
    }

    // (e) ACTION_HELP의 각 id가 client/src의 어떤 .tsx에 helpId="<id>"로 쓰였는지 (안 쓰였으면 실패)
    if (!tsxHelpIds.has(id)) {
      errors.push(`ACTION_HELP id가 사용되지 않음: ${id}`);
    }
  }

  // 반대로 TSX의 helpId="..."가 ACTION_HELP에 없으면 실패
  for (const usedId of tsxHelpIds) {
    if (!actions || !actions[usedId]) {
      errors.push(`TSX에서 사용된 helpId가 ACTION_HELP에 없음: ${usedId}`);
    }
  }

  return {
    pass: errors.length === 0,
    errors,
  };
}

export async function checkAdminHelpGate(baseDir = defaultBaseDir) {
  try {
    const { tsImport } = await import("tsx/esm/api");
    const { pathToFileURL } = await import("node:url");
    const screensPath = pathToFileURL(path.resolve(baseDir, "client/src/lib/adminHelp/screens.ts")).href;
    const actionsPath = pathToFileURL(path.resolve(baseDir, "client/src/lib/adminHelp/actions.ts")).href;

    const screensMod = await tsImport(screensPath, import.meta.url);
    const actionsMod = await tsImport(actionsPath, import.meta.url);

    const navFile = path.resolve(baseDir, "client/src/components/admin/AdminNavAccordion.tsx");
    const navContent = fs.readFileSync(navFile, "utf-8");
    const navRoutes = extractNavRoutesFromAccordion(navContent);

    const tsxHelpIds = scanTsxHelpIds(path.resolve(baseDir, "client/src"));

    const fileReader = (relPath) => fs.readFileSync(path.resolve(baseDir, relPath), "utf-8");

    const result = judgeAdminHelp({
      screens: screensMod.SCREEN_HELP,
      helpComplete: screensMod.HELP_COMPLETE,
      actions: actionsMod.ACTION_HELP,
      navRoutes,
      fileReader,
      tsxHelpIds,
    });

    if (result.pass) {
      return {
        name: "관리자 도움말 원장·낡음 (check-admin-help)",
        pass: true,
      };
    }

    return {
      name: "관리자 도움말 원장·낡음 (check-admin-help)",
      pass: false,
      error: `총 ${result.errors.length}건 위반:\n` + result.errors.map((e) => `  - ${e}`).join("\n"),
    };
  } catch (err) {
    return {
      name: "관리자 도움말 원장·낡음 (check-admin-help)",
      pass: false,
      error: `게이트 실행 실패: ${err.message}`,
    };
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  (async () => {
    const res = await checkAdminHelpGate(defaultBaseDir);
    if (res.pass) {
      console.log(`✅ [check-admin-help] PASS: ${res.name}`);
      process.exit(0);
    } else {
      console.error(`❌ [check-admin-help] FAIL: ${res.name}\n${res.error}`);
      process.exit(1);
    }
  })();
}
