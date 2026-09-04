import path from "path";
import { fileURLToPath } from "url";
import { runStaticGuard } from "./harness/01-static-guard.mjs";
import { runBusinessGuard } from "./harness/02-business-guard.mjs";
import { runLifecycleSimulation } from "./harness/03-lifecycle-simulation.mjs";
import { checkPublicProcedures } from "./harness/scan-public-procedures.mjs";
import { checkSecretScan } from "./harness/secret-scan.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const baseDir = path.resolve(__dirname, "..");

async function main() {
  console.log("\n============================================================");
  console.log("🛡️  [COWAY PLATFORM] 검증 하네스 (Verification Harness)");
  console.log("============================================================\n");

  const start = Date.now();
  const tier1 = await runStaticGuard(baseDir);
  const publicProcGate = await checkPublicProcedures(baseDir);
  const secretScanGate = await checkSecretScan(baseDir);
  tier1.gates.push(publicProcGate, secretScanGate);
  const tier2 = await runBusinessGuard(baseDir);
  const tier3 = await runLifecycleSimulation(baseDir);

  const elapsed = ((Date.now() - start) / 1000).toFixed(2);
  const tiers = [tier1, tier2, tier3];

  let totalGates = 0;
  let passedGates = 0;
  let failedGates = 0;
  const failures = [];

  for (const t of tiers) {
    console.log(`📌 ${t.name}`);
    for (const g of t.gates) {
      totalGates++;
      if (g.pass) {
        passedGates++;
        console.log(`  ✅ PASS : ${g.name}`);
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
