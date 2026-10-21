import fs from "fs";
import { execSync } from "child_process";
import path from "path";
import { fileURLToPath } from "url";
import { runStaticGuard } from "./harness/01-static-guard.mjs";
import { runBusinessGuard } from "./harness/02-business-guard.mjs";
import { runLifecycleSimulation } from "./harness/03-lifecycle-simulation.mjs";
import { checkPublicProcedures } from "./harness/scan-public-procedures.mjs";
import { checkSecretScan } from "./harness/secret-scan.mjs";
import { checkIndexesGate } from "./harness/check-indexes.mjs";
import { checkUnboundedQueriesGate } from "./harness/check-unbounded-queries.mjs";
import { checkStaticShellGate } from "./check-static-shell.mjs";
import { checkJsonImportsGate } from "./check-json-imports.mjs";
import { checkFakeFallbackGate } from "./check-fake-fallback.mjs";
import { checkNullMoneyGate } from "./check-null-money.mjs";
import { checkEnvDocGate } from "./check-env-doc.mjs";
import { checkFirestoreUndefinedGate } from "./check-firestore-undefined.mjs";
import { checkRbacParityGate } from "./check-rbac-parity.mjs";
import { checkHardcodedMoneyGate } from "./check-hardcoded-money.mjs";
import { checkIndexParityGate } from "./check-index-parity.mjs";
import { checkAdminContrastGate } from "./check-admin-contrast.mjs";
import { checkBranchScopeGate } from "./check-branch-scope.mjs";
import { checkTestIsolationGate } from "./check-test-isolation.mjs";
import { checkLocaleScriptGate } from "./check-locale-script.mjs";
import { checkFontsGate } from "./check-fonts.mjs";
import { checkHomeContrastGate } from "./check-home-contrast.mjs";
import { checkAdminQaGate } from "./check-admin-qa.mjs";
import { checkAdminLiveGate } from "./check-admin-live.mjs";
import { checkPublicUxGate } from "./check-public-ux.mjs";
import { checkPartnersUxGate } from "./check-partners-ux.mjs";
import { checkRoleUxGate } from "./check-role-ux.mjs";
import { checkNodeEngines } from "./check-node-engines.mjs";
import { checkAdminColorTokensGate } from "./check-admin-color-tokens.mjs";
import { checkAdminHelpGate } from "./check-admin-help.mjs";
import { checkCssClassesGate } from "./check-css-classes.mjs";
import { checkReadBudgetGate } from "./check-read-budget.mjs";
import { runDsGates } from "./harness/ds-gates.mjs";
import { runFullBuild, runStoreGuard, checkWiring } from "./harness/04-store-guard.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const baseDir = path.resolve(__dirname, "..");

function checkAuditGate(baseDir) {
  try {
    const isWin = process.platform === "win32";
    const npmCmd = isWin ? "npm.cmd" : "npm";
    execSync(`${npmCmd} audit --omit=dev --audit-level=high`, {
      cwd: baseDir,
      stdio: "pipe",
      timeout: 30000,
    });
    return {
      name: "의존성 보안 감사 (npm audit high 0건)",
      pass: true,
    };
  } catch (err) {
    const output = err.stdout?.toString() || err.stderr?.toString() || err.message || "";
    const isNetworkError = ["ETIMEDOUT", "ENOTFOUND", "ECONNRESET", "ECONNREFUSED", "EAI_AGAIN", "Service Unavailable", "audit endpoint returned an error", "request to https://registry.npmjs.org", "ERR_SOCKET_TIMEOUT"].some((s) => err.code === s || output.includes(s));

    if (isNetworkError) {
      if (process.env.CI) {
        return {
          name: "의존성 보안 감사 (npm audit high 0건)",
          pass: false,
          error: `CI 환경에서는 감사 네트워크 스킵이 허용되지 않습니다: ${output.slice(0, 300)}`,
        };
      }
      return {
        name: "의존성 보안 감사 (npm audit high 0건)",
        pass: true,
        skipped: true,
      };
    }

    return {
      name: "의존성 보안 감사 (npm audit high 0건)",
      pass: false,
      error: `npm audit failed: ${output.slice(0, 300)}`,
    };
  }
}

import { FACTS_GATE_NAMES, applySkipFactsGate, filterFactsGates } from "./harness/skipFacts.mjs";
export { FACTS_GATE_NAMES, applySkipFactsGate, filterFactsGates };

async function main() {
  const skipFacts = process.env.HARNESS_SKIP_FACTS === "1";
  console.log("\n============================================================");
  console.log("🛡️  [COWAY PLATFORM] 검증 하네스 (Verification Harness)");
  console.log("============================================================\n");

  const start = Date.now();
  const buildGate = runFullBuild(baseDir);
  const tier1 = await runStaticGuard(baseDir);
  tier1.gates.push(
    await checkPublicProcedures(baseDir), await checkSecretScan(baseDir), checkAuditGate(baseDir),
    checkIndexesGate(baseDir), checkUnboundedQueriesGate(baseDir), await checkStaticShellGate(baseDir),
    await checkJsonImportsGate(baseDir), await checkFakeFallbackGate(baseDir), await checkNullMoneyGate(baseDir),
    await checkEnvDocGate(baseDir), await checkFirestoreUndefinedGate(baseDir), await checkRbacParityGate(baseDir),
    await checkHardcodedMoneyGate(baseDir), checkIndexParityGate(baseDir), checkAdminContrastGate(baseDir),
    await checkBranchScopeGate(baseDir), await checkTestIsolationGate(baseDir), checkLocaleScriptGate(baseDir),
    await checkFontsGate(baseDir), checkHomeContrastGate(baseDir), await checkAdminQaGate(baseDir),
    await checkPublicUxGate(baseDir), await checkPartnersUxGate(baseDir), await checkRoleUxGate(baseDir),
    await checkNodeEngines(baseDir), checkAdminColorTokensGate(baseDir), await checkAdminHelpGate(baseDir),
    await checkCssClassesGate(baseDir), await checkAdminLiveGate(baseDir), await checkReadBudgetGate(baseDir),
    ...(await runDsGates(baseDir))
  );
  tier1.gates.unshift(buildGate);
  const tierStoreGuard = await runStoreGuard(baseDir);
  const tier2 = await runBusinessGuard(baseDir);
  const tier3 = await runLifecycleSimulation(baseDir);

  const elapsed = ((Date.now() - start) / 1000).toFixed(2);
  const tiers = [tier1, tierStoreGuard, tier2, tier3];
  const allGateNames = tiers.flatMap((t) => t.gates.map((g) => g.name));
  tierStoreGuard.gates.push(checkWiring(allGateNames));

  let totalGates = 0;
  let passedGates = 0;
  let failedGates = 0;
  const failures = [];

  for (const t of tiers) {
    console.log(`📌 ${t.name}`);
    for (const rawGate of t.gates) {
      const g = applySkipFactsGate(rawGate, skipFacts);
      totalGates++;
      if (g.pass) {
        passedGates++;
        if (g.skipped) {
          console.log(`  ⚠️  SKIP(${g.skipReason || "네트워크 불가"}) : ${g.name}`);
        } else {
          console.log(`  ✅ PASS : ${g.name}`);
        }
      } else {
        failedGates++;
        console.log(`  ❌ FAIL : ${g.name}`);
        if (g.error) {
          console.log(`      ⚠️  ${g.error}`);
        }
        failures.push({ tier: t.name, gate: g.name, error: g.error });
      }
    }
    console.log("");
  }

  console.log("------------------------------------------------------------");
  console.log(`📊  검증 결과: 총 ${totalGates}개 게이트 중 ${passedGates}개 통과 / ${failedGates}개 실패 (소요 시간: ${elapsed}초)`);
  console.log("------------------------------------------------------------\n");

  if (failedGates === 0) {
    console.log("🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.\n");
    process.exit(0);
  } else {
    console.error(`🚨  [검증 실패] ${failedGates}개 게이트에서 오류가 발생했습니다. 오류를 수정한 후 다시 실행하세요:\n`);
    for (const f of failures) {
      console.error(`  - [${f.tier}] ${f.gate}: ${f.error || "실패"}`);
    }
    console.error("\n");
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("하네스 실행 중 크래시 발생:", err);
  process.exit(1);
});
